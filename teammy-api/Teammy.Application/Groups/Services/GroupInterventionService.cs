using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Groups.Services;

public sealed class GroupInterventionService(
    IGroupReadOnlyQueries groups,
    IGroupRepository groupRepository,
    IGroupInterventionRepository interventionRepository,
    IKanbanRepository kanban,
    IGroupMembershipService membership,
    IRecruitmentPostRepository posts,
    IInvitationRepository invitations,
    IInvitationNotifier invitationNotifier,
    IGroupStatusNotifier groupStatus,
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
            if (!await groupRepository.LockMembershipUserAsync(userId, ct))
                throw new NotFoundException("Không tìm thấy sinh viên.");
            await DetachMemberAsync(from, userId, ct);
            return await JoinGroupAsync(to, userId, ct);
        }, ct);

        await BroadcastRevokedAsync(userId, revoked, ct);
        await groupStatus.RevokeGroupAccessAsync(fromGroupId, [userId], ct);
        var metadata = new { reason, fromGroupId, toGroupId = to.Id };
        await LogAsync(actorUserId, "GROUP_MEMBER_TRANSFERRED_OUT", from, userId,
            $"Điều phối viên chuyển thành viên sang nhóm {to.Name}.", metadata, ct, [userId]);
        await LogAsync(actorUserId, "GROUP_MEMBER_TRANSFERRED_IN", to, userId,
            $"Điều phối viên chuyển thành viên từ nhóm {from.Name} sang.", metadata, ct);
    }

    public async Task ChangeLeaderAsync(Guid groupId, Guid actorUserId, ChangeLeaderRequest request, CancellationToken ct)
    {
        var reason = RequireReason(request.Reason);
        var group = await GetGroupAsync(groupId, ct);
        EnsureNotClosed(group.Status);

        var members = await groups.ListActiveMembersAsync(groupId, ct);
        var leader = members.FirstOrDefault(m => m.Role == "leader")
            ?? throw new ConflictException("Nhóm chưa có trưởng nhóm.");
        if (leader.UserId == request.NewLeaderUserId)
            throw new ConflictException("Người này đã là trưởng nhóm.");

        await unitOfWork.ExecuteAsync(async () =>
        {
            EnsureNotClosed(await groupRepository.LockGroupStatusAsync(groupId, ct));
            await groupRepository.TransferLeadershipAsync(groupId, leader.UserId, request.NewLeaderUserId, ct);
        }, ct);

        await LogAsync(actorUserId, "GROUP_LEADER_CHANGED_BY_MODERATOR", group, request.NewLeaderUserId,
            "Điều phối viên đổi trưởng nhóm.", new { reason, previousLeaderId = leader.UserId, newLeaderId = request.NewLeaderUserId }, ct,
            members.Select(m => m.UserId).Concat(MentorIds(group)).ToList());
    }

    public async Task DissolveGroupAsync(Guid groupId, Guid actorUserId, DissolveGroupRequest request, CancellationToken ct)
    {
        var reason = RequireReason(request.Reason);
        var group = await GetGroupAsync(groupId, ct);
        EnsureNotClosed(group.Status);
        var members = await groups.ListActiveMembersAsync(groupId, ct);

        var outcome = await unitOfWork.ExecuteAsync(async () =>
        {
            EnsureNotClosed(await groupRepository.LockGroupStatusAsync(groupId, ct));
            var result = await interventionRepository.DissolveAsync(groupId, ct);
            await posts.CloseAllOpenPostsForGroupAsync(groupId, ct);
            return result;
        }, ct);

        await BroadcastRevokedAsync(outcome.RevokedInvitations, ct);
        await groupStatus.RevokeGroupAccessAsync(groupId, outcome.MemberIds, ct);
        await LogAsync(actorUserId, "GROUP_DISSOLVED", group, null,
            $"Điều phối viên giải tán nhóm {group.Name}.",
            new { reason, previousStatus = group.Status, releasedTopicId = outcome.ReleasedTopicId, memberIds = outcome.MemberIds }, ct,
            members.Select(m => m.UserId).Concat(MentorIds(group)).ToList());
    }

    public async Task MergeGroupsAsync(Guid sourceGroupId, Guid actorUserId, MergeGroupsRequest request, CancellationToken ct)
    {
        var reason = RequireReason(request.Reason);
        if (sourceGroupId == request.KeepGroupId)
            throw new BadRequestException("Nhóm giữ lại phải khác nhóm bị gộp.");

        var source = await GetGroupAsync(sourceGroupId, ct);
        var keep = await GetGroupAsync(request.KeepGroupId, ct);
        EnsureMergeable(source, keep);

        var outcome = await unitOfWork.ExecuteAsync(async () =>
        {
            // Khóa hai nhóm theo thứ tự cố định để hai lần gộp ngược chiều không khóa chéo nhau.
            foreach (var id in new[] { sourceGroupId, request.KeepGroupId }.OrderBy(id => id))
            {
                var status = await groupRepository.LockGroupStatusAsync(id, ct);
                EnsureNotClosed(status);
                // Trạng thái có thể đổi sau lần kiểm tra ngoài transaction.
                if (string.Equals(status, "pending_close", StringComparison.OrdinalIgnoreCase))
                    throw new ConflictException("Không gộp nhóm đang chờ mentor xác nhận đóng.");
            }

            var (_, sourceCount) = await groups.GetGroupCapacityAsync(sourceGroupId, ct);
            var (keepMax, keepCount) = await groups.GetGroupCapacityAsync(request.KeepGroupId, ct);
            if (sourceCount + keepCount > keepMax)
                throw new ConflictException($"Nhóm giữ lại chỉ nhận tối đa {keepMax} thành viên, sau khi gộp sẽ có {sourceCount + keepCount}.");

            await kanban.EnsureBoardForGroupAsync(request.KeepGroupId, ct);
            var result = await interventionRepository.MergeAsync(sourceGroupId, request.KeepGroupId, ct);
            await posts.CloseAllOpenPostsForGroupAsync(sourceGroupId, ct);
            if (result.MovedMemberIds.Count > 0)
                await groupRepository.RefreshSkillsForMemberAsync(result.MovedMemberIds[0], ct);
            return result;
        }, ct);

        await BroadcastRevokedAsync(outcome.RevokedInvitations, ct);
        await groupStatus.RevokeGroupAccessAsync(sourceGroupId, outcome.MovedMemberIds, ct);
        var metadata = new
        {
            reason, sourceGroupId, keepGroupId = keep.Id, movedMemberIds = outcome.MovedMemberIds,
            outcome.TopicMoved, releasedTopicId = outcome.ReleasedTopicId, outcome.MovedTasks
        };
        await LogAsync(actorUserId, "GROUP_MERGED", keep, null,
            $"Điều phối viên gộp nhóm {source.Name} vào nhóm này.", metadata, ct);
        // Mentor của nhóm bị gộp không còn gắn với nhóm nào nếu đề tài không chuyển theo.
        await LogAsync(actorUserId, "GROUP_MERGED_INTO", source, null,
            $"Nhóm {source.Name} đã được gộp vào nhóm {keep.Name}.", metadata, ct,
            MentorIds(source).ToList());
    }

    public async Task RemoveMemberAsync(Guid groupId, Guid userId, Guid actorUserId, RemoveMemberRequest request, CancellationToken ct)
    {
        var reason = RequireReason(request.Reason);
        var group = await GetGroupAsync(groupId, ct);

        await unitOfWork.ExecuteAsync(async () =>
        {
            if (!await groupRepository.LockMembershipUserAsync(userId, ct))
                throw new NotFoundException("Không tìm thấy sinh viên.");
            await DetachMemberAsync(group, userId, ct);
        }, ct);

        await groupStatus.RevokeGroupAccessAsync(groupId, [userId], ct);
        await LogAsync(actorUserId, "GROUP_MEMBER_REMOVED_BY_MODERATOR", group, userId,
            "Điều phối viên loại thành viên khỏi nhóm.", new { reason, groupId }, ct, [userId]);
    }

    // Vào nhóm có khóa sĩ số, rồi làm đủ các hiệu ứng phụ như luồng sinh viên tự vào nhóm.
    private async Task<IReadOnlyList<(Guid InvitationId, Guid GroupId)>> JoinGroupAsync(GroupDetailDto group, Guid userId, CancellationToken ct)
    {
        await membership.AddMemberAsync(group.Id, userId, () => Task.CompletedTask, ct, moderatorOverride: true);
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

        if (!await groupRepository.LeaveGroupAsync(group.Id, userId, ct, removed: true))
            throw new NotFoundException("Không tìm thấy thành viên trong nhóm.");
    }

    private static void EnsureNotClosed(string? status)
    {
        if (string.Equals(status, "closed", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Nhóm đã đóng. Không thể can thiệp.");
    }

    private static void EnsureMergeable(GroupDetailDto source, GroupDetailDto keep)
    {
        EnsureNotClosed(source.Status);
        EnsureNotClosed(keep.Status);
        if (source.SemesterId != keep.SemesterId)
            throw new ConflictException("Hai nhóm phải thuộc cùng học kỳ.");
        if (source.MajorId.HasValue && keep.MajorId.HasValue && source.MajorId != keep.MajorId)
            throw new ConflictException("Hai nhóm phải cùng chuyên ngành.");
        if (string.Equals(source.Status, "pending_close", StringComparison.OrdinalIgnoreCase)
            || string.Equals(keep.Status, "pending_close", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Không gộp nhóm đang chờ mentor xác nhận đóng.");
    }

    private static IEnumerable<Guid> MentorIds(GroupDetailDto group) => group.MentorIds ?? [];

    private async Task BroadcastRevokedAsync(IReadOnlyList<(Guid InvitationId, Guid InviteeUserId)> revoked, CancellationToken ct)
    {
        foreach (var (invitationId, inviteeUserId) in revoked)
            await invitationNotifier.NotifyInvitationStatusAsync(inviteeUserId, invitationId, "revoked", ct);
    }

    private async Task BroadcastRevokedAsync(Guid userId, IReadOnlyList<(Guid InvitationId, Guid GroupId)> revoked, CancellationToken ct)
    {
        foreach (var (invitationId, groupId) in revoked)
        {
            await invitationNotifier.NotifyInvitationStatusAsync(userId, invitationId, "revoked", ct);
            await invitationNotifier.NotifyGroupPendingAsync(groupId, ct);
        }
    }

    private Task LogAsync(Guid actorUserId, string action, GroupDetailDto group, Guid? targetUserId, string message, object metadata, CancellationToken ct, IReadOnlyCollection<Guid>? notifyUserIds = null)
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
