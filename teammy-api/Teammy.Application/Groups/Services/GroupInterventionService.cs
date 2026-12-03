using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Groups.Services;

public sealed class GroupInterventionService(
    IGroupReadOnlyQueries groups,
    IGroupRepository groupRepository,
    IGroupMembershipService membership,
    IRecruitmentPostRepository posts,
    IInvitationRepository invitations,
    IInvitationNotifier invitationNotifier,
    IActivityLogService activityLog,
    IUnitOfWork unitOfWork) : IGroupInterventionService
{
    public async Task PlaceStudentAsync(Guid groupId, Guid actorUserId, PlaceStudentRequest request, CancellationToken ct)
    {
        var reason = RequireReason(request.Reason);
        var group = await GetGroupAsync(groupId, ct);

        var revoked = await unitOfWork.ExecuteAsync(
            () => JoinGroupAsync(group, request.UserId, ct), ct);

        await BroadcastRevokedAsync(request.UserId, revoked, ct);
        await LogAsync(actorUserId, "GROUP_MEMBER_PLACED", group, request.UserId,
            $"Điều phối viên xếp sinh viên vào nhóm {group.Name}.", new { reason, groupId }, ct);
    }

    public async Task TransferMemberAsync(Guid fromGroupId, Guid userId, Guid actorUserId, TransferMemberRequest request, CancellationToken ct)
    {
        var reason = RequireReason(request.Reason);
        if (fromGroupId == request.TargetGroupId)
            throw new BadRequestException("Nhóm đích phải khác nhóm hiện tại.");

        var from = await GetGroupAsync(fromGroupId, ct);
        var to = await GetGroupAsync(request.TargetGroupId, ct);
        if (from.SemesterId != to.SemesterId)
            throw new ConflictException("Hai nhóm phải thuộc cùng học kỳ.");

        var revoked = await unitOfWork.ExecuteAsync(async () =>
        {
            await DetachMemberAsync(from, userId, ct);
            return await JoinGroupAsync(to, userId, ct);
        }, ct);

        await BroadcastRevokedAsync(userId, revoked, ct);
        var metadata = new { reason, fromGroupId, toGroupId = to.Id };
        await LogAsync(actorUserId, "GROUP_MEMBER_TRANSFERRED_OUT", from, userId,
            $"Điều phối viên chuyển thành viên sang nhóm {to.Name}.", metadata, ct, [userId]);
        await LogAsync(actorUserId, "GROUP_MEMBER_TRANSFERRED_IN", to, userId,
            $"Điều phối viên chuyển thành viên từ nhóm {from.Name} sang.", metadata, ct);
    }

    public async Task RemoveMemberAsync(Guid groupId, Guid userId, Guid actorUserId, RemoveMemberRequest request, CancellationToken ct)
    {
        var reason = RequireReason(request.Reason);
        var group = await GetGroupAsync(groupId, ct);

        await unitOfWork.ExecuteAsync(() => DetachMemberAsync(group, userId, ct), ct);

        await LogAsync(actorUserId, "GROUP_MEMBER_REMOVED_BY_MODERATOR", group, userId,
            "Điều phối viên loại thành viên khỏi nhóm.", new { reason, groupId }, ct, [userId]);
    }

    // Vào nhóm có khóa sĩ số, rồi làm đủ các hiệu ứng phụ như luồng sinh viên tự vào nhóm.
    private async Task<IReadOnlyList<(Guid InvitationId, Guid GroupId)>> JoinGroupAsync(GroupDetailDto group, Guid userId, CancellationToken ct)
    {
        await membership.AddMemberAsync(group.Id, userId, () => Task.CompletedTask, ct);
        await posts.DeleteProfilePostsForUserAsync(userId, group.SemesterId, ct);
        await posts.RejectPendingApplicationsForUserInGroupAsync(group.Id, userId, ct);
        await posts.WithdrawPendingApplicationsForUserInSemesterAsync(userId, group.SemesterId, ct);
        return await invitations.RevokePendingForUserInSemesterAsync(userId, group.SemesterId, null, ct);
    }

    // Gỡ thành viên khỏi nhóm và khỏi các công việc chưa xong. Không để nhóm bị xóa vì hết người.
    private async Task DetachMemberAsync(GroupDetailDto group, Guid userId, CancellationToken ct)
    {
        var status = await groupRepository.LockGroupStatusAsync(group.Id, ct);
        if (string.Equals(status, "closed", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Nhóm đã đóng. Không thể thay đổi thành viên.");
        if (await groups.IsLeaderAsync(group.Id, userId, ct))
            throw new ConflictException("Không thể loại trưởng nhóm. Hãy đổi trưởng nhóm trước.");

        var (_, activeCount) = await groups.GetGroupCapacityAsync(group.Id, ct);
        if (activeCount <= 1)
            throw new ConflictException("Nhóm chỉ còn một thành viên. Hãy giải tán nhóm thay vì loại thành viên.");

        await groupRepository.UnassignOpenTasksAsync(group.Id, userId, ct);
        if (!await groupRepository.LeaveGroupAsync(group.Id, userId, ct))
            throw new NotFoundException("Không tìm thấy thành viên trong nhóm.");
    }

    private async Task BroadcastRevokedAsync(Guid userId, IReadOnlyList<(Guid InvitationId, Guid GroupId)> revoked, CancellationToken ct)
    {
        foreach (var (invitationId, groupId) in revoked)
        {
            await invitationNotifier.NotifyInvitationStatusAsync(userId, invitationId, "revoked", ct);
            await invitationNotifier.NotifyGroupPendingAsync(groupId, ct);
        }
    }

    private Task LogAsync(Guid actorUserId, string action, GroupDetailDto group, Guid targetUserId, string message, object metadata, CancellationToken ct, IReadOnlyCollection<Guid>? notifyUserIds = null)
        => activityLog.LogAsync(new ActivityLogCreateRequest(actorUserId, "group", action)
        {
            GroupId = group.Id,
            EntityId = group.Id,
            TargetUserId = targetUserId,
            Message = message,
            Metadata = metadata,
            NotifyGroup = notifyUserIds is null,
            NotifyUserIds = notifyUserIds
        }, ct);

    private async Task<GroupDetailDto> GetGroupAsync(Guid groupId, CancellationToken ct)
        => await groups.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");

    private static string RequireReason(string? reason)
        => string.IsNullOrWhiteSpace(reason)
            ? throw new BadRequestException("Vui lòng nhập lý do can thiệp.")
            : reason.Trim();
}
