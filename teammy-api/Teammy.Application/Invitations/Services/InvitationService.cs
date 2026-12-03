using Teammy.Application.Common.Exceptions;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Invitations.Dtos;
using Teammy.Application.Groups.Services;

namespace Teammy.Application.Invitations.Services;

public sealed class InvitationService(
    IGroupReadOnlyQueries groupQueries,
    IGroupRepository groupRepo,
    IGroupMembershipService membership,
    IRecruitmentPostRepository postRepo,
    IInvitationRepository repo,
    IInvitationReadOnlyQueries queries,
    ITopicReadOnlyQueries topicQueries,
    ITopicWriteRepository topicWrite,
    ISemesterReadOnlyQueries semesterQueries,
    IInvitationNotifier invitationNotifier,
    IActivityLogService activityLogService,
    IMentorQueries mentorQueries,
    IUnitOfWork unitOfWork
) : IInvitationService
{
    public async Task<Guid> InviteUserAsync(Guid groupId, Guid inviteeUserId, Guid invitedByUserId, string? message, CancellationToken ct)
    {
        var isLeader = await groupQueries.IsLeaderAsync(groupId, invitedByUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        var (maxMembers, activeCount) = await groupQueries.GetGroupCapacityAsync(groupId, ct);
        if (activeCount >= maxMembers) throw new ConflictException("Nhóm đã đủ thành viên.");
        await membership.EnsureEligibleAsync(groupId, inviteeUserId, ct);
        var now = DateTime.UtcNow;
        var expiresAt = now.AddDays(7);
        var existingAny = await queries.FindAnyAsync(groupId, inviteeUserId, ct);
        Guid invitationId;
        if (existingAny.HasValue)
        {
            var (dupId, status, topicId) = existingAny.Value;
            if (topicId is not null)
                throw new ConflictException("Người này đang có lời mời làm mentor của nhóm.");
            await repo.ResetPendingAsync(dupId, status, now, expiresAt, ct);
            invitationId = dupId;
        }
        else
        {
            invitationId = await repo.CreateAsync(groupId, inviteeUserId, invitedByUserId, message, expiresAt, null, ct);
        }
        var invitee = await queries.GetAsync(invitationId, ct);
        await BroadcastInvitationCreatedAsync(invitee, invitationId, inviteeUserId, groupId, "member", invitedByUserId, null, ct);
        await activityLogService.LogAsync(new ActivityLogCreateRequest(invitedByUserId, "group", "GROUP_MEMBER_INVITED")
        {
            GroupId = groupId,
            EntityId = groupId,
            TargetUserId = inviteeUserId,
            Message = "Trưởng nhóm gửi lời mời tham gia nhóm.",
            Metadata = new { invitationId }
        }, ct);

        return invitationId;
    }

    public async Task<IReadOnlyList<Guid>> InviteMentorAsync(Guid groupId, Guid topicId, Guid mentorUserId, Guid invitedByUserId, string? message, CancellationToken ct)
    {
        var isLeader = await groupQueries.IsLeaderAsync(groupId, invitedByUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");

        var topic = await topicQueries.GetByIdAsync(topicId, ct) ?? throw new NotFoundException("Không tìm thấy đề tài.");
        var mentorIds = topic.Mentors
            .Select(m => m.MentorId)
            .Distinct()
            .ToList();

        if (mentorIds.Count == 0)
            throw new ConflictException("Mentor không được phân công cho đề tài này.");

        if (mentorIds.Count == 1)
        {
            if (mentorIds[0] != mentorUserId)
                throw new ConflictException("Mentor không được phân công cho đề tài này.");
            var invitationId = await CreateMentorInviteInternalAsync(groupId, topicId, mentorUserId, invitedByUserId, message, invitedByIsMentor: false, ct);
            return new[] { invitationId };
        }

        // Đề tài có nhiều mentor: chỉ mời những người còn nhận thêm nhóm trong học kỳ.
        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        var maxGroups = await ReadMentorLimitAsync(group.SemesterId, ct);
        var availableMentorIds = new List<Guid>();
        foreach (var mid in mentorIds)
        {
            if (await HasCapacityAsync(mid, group.SemesterId, groupId, maxGroups, ct))
                availableMentorIds.Add(mid);
        }
        if (availableMentorIds.Count == 0)
            throw new ConflictException(FullMessage(maxGroups));

        var invitationIds = new List<Guid>();
        foreach (var mid in availableMentorIds)
        {
            var invitationId = await CreateMentorInviteInternalAsync(groupId, topicId, mid, invitedByUserId, message, invitedByIsMentor: false, ct);
            if (!invitationIds.Contains(invitationId))
                invitationIds.Add(invitationId);
        }

        return invitationIds;
    }

    public Task<Guid> RequestMentorAsync(Guid groupId, Guid topicId, Guid mentorUserId, string? message, CancellationToken ct)
        => CreateMentorInviteInternalAsync(groupId, topicId, mentorUserId, mentorUserId, message, invitedByIsMentor: true, ct);

    private async Task<Guid> CreateMentorInviteInternalAsync(Guid groupId, Guid topicId, Guid mentorUserId, Guid invitedByUserId, string? message, bool invitedByIsMentor, CancellationToken ct)
    {
        var detail = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (string.Equals(detail.Status, "active", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Nhóm đã ở trạng thái hoạt động.");

        var policy = await semesterQueries.GetPolicyAsync(detail.SemesterId, ct);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (policy is null || today < policy.TopicSelfSelectStart || today > policy.TopicSelfSelectEnd)
            throw new ConflictException("Đã hết thời gian tự chọn đề tài.");
        if (detail.CurrentMembers < policy.DesiredGroupSizeMin)
            throw new ConflictException($"Nhóm cần ít nhất {policy.DesiredGroupSizeMin} thành viên trước khi mời mentor.");

        if (detail.TopicId.HasValue && detail.TopicId.Value != topicId)
            throw new ConflictException("Nhóm đã được gán đề tài.");
        var pendingTopicId = await queries.GetPendingMentorTopicAsync(groupId, ct);
        if (pendingTopicId.HasValue && pendingTopicId.Value != topicId)
            throw new ConflictException("Nhóm đang có lời mời mentor chờ xử lý cho một đề tài khác.");
        var topic = await topicQueries.GetByIdAsync(topicId, ct) ?? throw new NotFoundException("Không tìm thấy đề tài.");
        var topicStatus = topic.Status?.ToLowerInvariant();
        var isGroupTopic = detail.TopicId.HasValue && detail.TopicId.Value == topicId;
        if (!string.Equals(topicStatus, "open", StringComparison.OrdinalIgnoreCase) && !isGroupTopic)
            throw new ConflictException("Đề tài không còn mở.");
        if (topic.SemesterId != detail.SemesterId)
            throw new ConflictException("Đề tài phải cùng học kỳ với nhóm.");
        EnsureTopicMajorMatchesGroup(topic.MajorId, detail.MajorId);
        if (topic.Mentors.All(m => m.MentorId != mentorUserId))
            throw new ConflictException("Mentor không được phân công cho đề tài này.");
        var maxGroups = policy.MaxGroupsPerMentor;
        if (!await HasCapacityAsync(mentorUserId, detail.SemesterId, groupId, maxGroups, ct))
            throw new ConflictException(invitedByIsMentor
                ? $"Bạn đã hướng dẫn đủ {maxGroups} nhóm trong học kỳ này."
                : FullMessage(maxGroups));

        var now = DateTime.UtcNow;
        var expiresAt = now.AddDays(7);
        var existingAny = await queries.FindAnyAsync(groupId, mentorUserId, ct);
        Guid invitationId;
        if (existingAny.HasValue)
        {
            var (dupId, status, existingTopicId) = existingAny.Value;
            if (existingTopicId is null)
                throw new ConflictException("Người này đang có lời mời làm thành viên của nhóm.");

            if (existingTopicId == topicId)
            {
                if (status == "pending")
                {
                    if (invitedByIsMentor)
                    {
                        throw new ConflictException("Trưởng nhóm đã gửi lời mời. Vui lòng chấp nhận lời mời đó.");
                    }

                    await repo.ResetPendingAsync(dupId, status, now, expiresAt, ct);
                    invitationId = dupId;
                }
                else
                {
                    throw new ConflictException("Lời mời đã tồn tại.");
                }
            }
            else
            {
                if (status == "pending")
                    throw new ConflictException("Đang có lời mời chờ xử lý cho đề tài khác.");

                invitationId = await repo.CreateAsync(groupId, mentorUserId, invitedByUserId, message, expiresAt, topicId, ct);
            }
        }
        else
        {
            invitationId = await repo.CreateAsync(groupId, mentorUserId, invitedByUserId, message, expiresAt, topicId, ct);
        }

        var detailDto = await queries.GetAsync(invitationId, ct);
        var invitationType = invitedByIsMentor ? "mentor_request" : "mentor";
        await BroadcastInvitationCreatedAsync(detailDto, invitationId, mentorUserId, groupId, invitationType, invitedByUserId, topicId, ct);

        if (invitedByIsMentor)
        {
            await repo.MarkMentorAwaitingLeaderAsync(invitationId, now, ct);
            await BroadcastStatusAsync(mentorUserId, groupId, invitationId, "pending_leader", ct);
        }

        return invitationId;
    }

    public async Task AcceptAsync(Guid invitationId, Guid currentUserId, CancellationToken ct)
    {
        var inv = await queries.GetAsync(invitationId, ct) ?? throw new NotFoundException("Không tìm thấy lời mời.");
        if (inv.InviteeUserId != currentUserId) throw new ForbiddenException("Lời mời này không dành cho bạn.");
        await EnsureInvitationActiveAsync(invitationId, inv, ct);
        if (inv.Status != "pending") throw new ConflictException("Lời mời đã được xử lý.");

        if (inv.TopicId.HasValue)
        {
            await AcceptMentorInvitationAsync(inv, ct);
            return;
        }

        var revoked = await unitOfWork.ExecuteAsync(async () =>
        {
            await membership.AddMemberAsync(inv.GroupId, currentUserId,
                () => repo.UpdateStatusAsync(invitationId, "accepted", DateTime.UtcNow, ct), ct);
            await postRepo.DeleteProfilePostsForUserAsync(currentUserId, inv.SemesterId, ct);
            await postRepo.RejectPendingApplicationsForUserInGroupAsync(inv.GroupId, currentUserId, ct);
            await postRepo.WithdrawPendingApplicationsForUserInSemesterAsync(currentUserId, inv.SemesterId, ct);
            return await repo.RevokePendingForUserInSemesterAsync(currentUserId, inv.SemesterId, invitationId, ct);
        }, ct);

        await membership.NotifyJoinedAsync(currentUserId, inv.GroupId, "Người dùng tham gia nhóm qua lời mời.", ct, invitationId);
        await BroadcastStatusAsync(inv.InviteeUserId, inv.GroupId, invitationId, "accepted", ct);
        foreach (var (revokedId, revokedGroupId) in revoked)
        {
            await BroadcastStatusAsync(currentUserId, revokedGroupId, revokedId, "revoked", ct);
        }
    }

    public async Task DeclineAsync(Guid invitationId, Guid currentUserId, CancellationToken ct)
    {
        var inv = await queries.GetAsync(invitationId, ct) ?? throw new NotFoundException("Không tìm thấy lời mời.");
        if (inv.InviteeUserId != currentUserId) throw new ForbiddenException("Lời mời này không dành cho bạn.");
        await EnsureInvitationActiveAsync(invitationId, inv, ct);
        if (inv.Status != "pending") throw new ConflictException("Lời mời đã được xử lý.");

        await repo.UpdateStatusAsync(invitationId, "rejected", DateTime.UtcNow, ct);
        await BroadcastStatusAsync(inv.InviteeUserId, inv.GroupId, invitationId, "rejected", ct);
    }
    public async Task CancelAsync(Guid invitationId, Guid currentUserId, CancellationToken ct)
    {
        var inv = await queries.GetAsync(invitationId, ct) ?? throw new NotFoundException("Không tìm thấy lời mời.");
        var isLeader = await groupQueries.IsLeaderAsync(inv.GroupId, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        await EnsureInvitationActiveAsync(invitationId, inv, ct);
        if (inv.Status != "pending") throw new ConflictException("Lời mời đã được xử lý.");
        await repo.UpdateStatusAsync(invitationId, "revoked", DateTime.UtcNow, ct);
        await BroadcastStatusAsync(inv.InviteeUserId, inv.GroupId, invitationId, "revoked", ct);
    }

    public async Task<IReadOnlyList<InvitationListItemDto>> ListMyInvitationsAsync(Guid currentUserId, string? status, Guid? semesterId, Guid? majorId, CancellationToken ct)
    {
        _ = await repo.ExpirePendingAsync(DateTime.UtcNow, ct);
        return await queries.ListForUserAsync(currentUserId, status, semesterId, majorId, ct);
    }
    public async Task ApproveMentorInvitationAsync(Guid invitationId, Guid leaderUserId, CancellationToken ct)
    {
        var inv = await queries.GetAsync(invitationId, ct) ?? throw new NotFoundException("Không tìm thấy lời mời.");
        if (!inv.TopicId.HasValue) throw new ConflictException("Đây không phải lời mời mentor.");
        var isLeader = await groupQueries.IsLeaderAsync(inv.GroupId, leaderUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        if (inv.InvitedBy != inv.InviteeUserId)
            throw new ConflictException("Lời mời mentor do trưởng nhóm gửi không cần trưởng nhóm duyệt.");
        await EnsureInvitationActiveAsync(invitationId, inv, ct);
        if (inv.Status != "pending") throw new ConflictException("Lời mời đã được xử lý.");
        if (!inv.RespondedAt.HasValue)
            await repo.MarkMentorAwaitingLeaderAsync(invitationId, DateTime.UtcNow, ct);

        await CompleteMentorAssignmentAsync(inv, ct);
    }

    public async Task RejectMentorInvitationAsync(Guid invitationId, Guid leaderUserId, CancellationToken ct)
    {
        var inv = await queries.GetAsync(invitationId, ct) ?? throw new NotFoundException("Không tìm thấy lời mời.");
        if (!inv.TopicId.HasValue) throw new ConflictException("Đây không phải lời mời mentor.");
        var isLeader = await groupQueries.IsLeaderAsync(inv.GroupId, leaderUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        await EnsureInvitationActiveAsync(invitationId, inv, ct);
        if (inv.Status != "pending") throw new ConflictException("Lời mời đã được xử lý.");

        if (!inv.RespondedAt.HasValue)
        {
            await CancelAsync(invitationId, leaderUserId, ct);
            return;
        }

        await repo.UpdateStatusAsync(invitationId, "rejected", DateTime.UtcNow, ct);
        await BroadcastStatusAsync(inv.InviteeUserId, inv.GroupId, invitationId, "rejected", ct);
    }

    private async Task AcceptMentorInvitationAsync(InvitationDetailDto inv, CancellationToken ct)
    {
        if (!inv.TopicId.HasValue)
            throw new ConflictException("Lời mời mentor không hợp lệ.");
        if (inv.RespondedAt.HasValue)
            throw new ConflictException("Lời mời đã được xử lý.");

        if (inv.InvitedBy == inv.InviteeUserId)
        {
            await repo.MarkMentorAwaitingLeaderAsync(inv.InvitationId, DateTime.UtcNow, ct);
            await BroadcastStatusAsync(inv.InviteeUserId, inv.GroupId, inv.InvitationId, "pending_leader", ct);
            return;
        }

        await CompleteMentorAssignmentAsync(inv, ct);
    }

    private async Task CompleteMentorAssignmentAsync(InvitationDetailDto inv, CancellationToken ct)
    {
        if (!inv.TopicId.HasValue)
            throw new ConflictException("Lời mời mentor không hợp lệ.");
        var topicId = inv.TopicId.Value;
        var (autoAccepted, rejectedSameTopic) = await unitOfWork.ExecuteAsync(async () =>
        {
            await groupRepo.LockGroupStatusAsync(inv.GroupId, ct);
            var group = await groupQueries.GetGroupAsync(inv.GroupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (group.TopicId.HasValue && group.TopicId.Value != inv.TopicId.Value)
                throw new ConflictException("Nhóm đã gắn với một đề tài khác.");
            if (group.Status != "recruiting")
                throw new ConflictException("Nhóm không còn ở trạng thái tuyển thành viên.");
            if (!await topicWrite.LockAsync(topicId, ct))
                throw new NotFoundException("Không tìm thấy đề tài.");
            var topic = await topicQueries.GetByIdAsync(topicId, ct) ?? throw new NotFoundException("Không tìm thấy đề tài.");
            EnsureTopicMajorMatchesGroup(topic.MajorId, group.MajorId);
            var topicStatus = topic.Status?.ToLowerInvariant();
            var groupHasTopic = group.TopicId.HasValue && group.TopicId.Value == inv.TopicId.Value;
            if (!string.Equals(topicStatus, "open", StringComparison.OrdinalIgnoreCase) && !groupHasTopic)
                throw new ConflictException("Đề tài đã đóng.");
            if (topic.SemesterId != group.SemesterId)
                throw new ConflictException("Đề tài không cùng học kỳ với nhóm.");
            if (topic.Mentors.All(m => m.MentorId != inv.InviteeUserId))
                throw new ConflictException("Bạn không được phân công làm mentor cho đề tài này.");
            var policy = await semesterQueries.GetPolicyAsync(group.SemesterId, ct);
            if (policy is null || group.CurrentMembers < policy.DesiredGroupSizeMin)
                throw new ConflictException("Nhóm chưa đạt sĩ số tối thiểu để mentor nhận hướng dẫn.");
            var maxGroups = policy.MaxGroupsPerMentor;
            var pending = await queries.ListPendingMentorInvitesForGroupTopicAsync(inv.GroupId, topicId, inv.InvitationId, ct);
            var mentorIds = pending.Where(i => i.InvitedBy != i.InviteeUserId).Select(i => i.InviteeUserId)
                .Append(inv.InviteeUserId).Distinct().Order();
            foreach (var id in mentorIds)
                await groupRepo.LockMembershipUserAsync(id, ct);
            if (!await mentorQueries.IsActiveMentorAsync(inv.InviteeUserId, ct)
                || !await HasCapacityAsync(inv.InviteeUserId, group.SemesterId, inv.GroupId, maxGroups, ct))
                throw new ConflictException(FullMessage(maxGroups));
            var (maxMembers, activeCount) = await groupQueries.GetGroupCapacityAsync(inv.GroupId, ct);
            await repo.UpdateStatusAsync(inv.InvitationId, "accepted", DateTime.UtcNow, ct);
            await groupRepo.UpdateGroupAsync(inv.GroupId, null, null, null, topicId, inv.InviteeUserId, null, ct);
            await topicWrite.SetStatusAsync(topicId, "closed", ct);
            if (activeCount >= maxMembers)
                await postRepo.CloseAllOpenPostsForGroupAsync(inv.GroupId, ct);
            var accepted = new List<(Guid InvitationId, Guid InviteeUserId)>();
            foreach (var (otherInvitationId, inviteeUserId, invitedByUserId) in pending)
            {
                if (invitedByUserId == inviteeUserId)
                    continue;
                // Đồng mentor đã đủ nhóm thì không tự nhận thay; lời mời của họ vẫn chờ xử lý.
                if (!await mentorQueries.IsActiveMentorAsync(inviteeUserId, ct)
                    || !await HasCapacityAsync(inviteeUserId, group.SemesterId, inv.GroupId, maxGroups, ct))
                    continue;

                if (!await repo.TryUpdatePendingStatusAsync(otherInvitationId, "accepted", DateTime.UtcNow, ct))
                    continue;

                await groupRepo.UpdateGroupAsync(inv.GroupId, null, null, null, null, inviteeUserId, null, ct);
                accepted.Add((otherInvitationId, inviteeUserId));
            }

            var rejected = await repo.RejectPendingMentorInvitesForTopicAsync(topicId, inv.InvitationId, inv.GroupId, ct);
            return (accepted, rejected);
        }, ct);

        await BroadcastStatusAsync(inv.InviteeUserId, inv.GroupId, inv.InvitationId, "accepted", ct);
        foreach (var (otherInvitationId, inviteeUserId) in autoAccepted)
            await BroadcastStatusAsync(inviteeUserId, inv.GroupId, otherInvitationId, "accepted", ct);
        foreach (var (otherInvitationId, inviteeUserId, groupId, invitedByUserId) in rejectedSameTopic)
        {
            await BroadcastStatusAsync(inviteeUserId, groupId, otherInvitationId, "rejected", ct);
        }
    }

    private static string FullMessage(int maxGroups)
        => $"Mentor đã hướng dẫn đủ {maxGroups} nhóm trong học kỳ này, vui lòng chọn mentor khác.";

    private async Task<int> ReadMentorLimitAsync(Guid semesterId, CancellationToken ct)
        => (await semesterQueries.GetPolicyAsync(semesterId, ct))?.MaxGroupsPerMentor ?? MentorPolicy.DefaultMaxGroupsPerSemester;

    /// <summary>Mentor còn nhận thêm nhóm trong học kỳ không (không tính chính nhóm đang xét).</summary>
    private async Task<bool> HasCapacityAsync(Guid mentorId, Guid semesterId, Guid groupId, int maxGroups, CancellationToken ct)
        => await mentorQueries.CountGroupsInSemesterAsync(mentorId, semesterId, groupId, ct) < maxGroups;

    private static void EnsureTopicMajorMatchesGroup(Guid? topicMajorId, Guid? groupMajorId)
    {
        if (topicMajorId.HasValue && topicMajorId != groupMajorId)
            throw new ConflictException("Chuyên ngành của đề tài phải trùng với chuyên ngành của nhóm.");
    }

    private async Task EnsureInvitationActiveAsync(Guid invitationId, InvitationDetailDto inv, CancellationToken ct)
    {
        if (inv.ExpiresAt.HasValue && inv.ExpiresAt.Value <= DateTime.UtcNow)
        {
            await repo.UpdateStatusAsync(invitationId, "expired", DateTime.UtcNow, ct);
            throw new ConflictException("Lời mời đã hết hạn.");
        }
    }
    private async Task BroadcastInvitationCreatedAsync(InvitationDetailDto? detail, Guid invitationId, Guid inviteeUserId, Guid groupId, string type, Guid invitedBy, Guid? topicId, CancellationToken ct)
    {
        var dto = detail is not null
            ? ToRealtimeDto(detail)
            : new InvitationRealtimeDto(invitationId, groupId, null, type, "pending", DateTime.UtcNow, invitedBy, topicId, null);

        await invitationNotifier.NotifyInvitationCreatedAsync(detail?.InviteeUserId ?? inviteeUserId, dto, ct);
        await invitationNotifier.NotifyGroupPendingAsync(groupId, ct);
    }
    private Task BroadcastStatusAsync(Guid inviteeUserId, Guid groupId, Guid invitationId, string status, CancellationToken ct)
        => Task.WhenAll(
            invitationNotifier.NotifyInvitationStatusAsync(inviteeUserId, invitationId, status, ct),
            invitationNotifier.NotifyGroupPendingAsync(groupId, ct));

    private static InvitationRealtimeDto ToRealtimeDto(InvitationDetailDto detail)
        => new(detail.InvitationId, detail.GroupId, detail.GroupName, detail.Type, detail.Status, detail.CreatedAt, detail.InvitedBy, detail.TopicId, detail.TopicTitle);

}
