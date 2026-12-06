using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Groups.Services;

public sealed class GroupLifecycleService(
    IGroupRepository repo,
    IGroupAccessQueries groupAccess,
    IGroupReadOnlyQueries queries,
    IRecruitmentPostRepository postRepo,
    IActivityLogService activityLogService,
    ISemesterReadOnlyQueries semesterQueries,
    IGroupStatusNotifier groupStatusNotifier,
    IUnitOfWork unitOfWork) : IGroupLifecycleService, IGroupScheduledTransitionsService
{
    private readonly Dictionary<Guid, SemesterPolicyDto?> _semesterPolicyCache = new();

    private Task LogAsync(ActivityLogCreateRequest request, CancellationToken ct)
        => activityLogService.LogAsync(request, ct);

    public async Task RunScheduledTransitionsAsync(DateOnly today, CancellationToken ct)
    {
        var groups = await queries.ListGroupsAsync(null, null, null, ct);
        foreach (var group in groups.Where(group => group.Status != "closed"))
        {
            if (await MaybeAutoCloseGroupAsync(group, today, ct))
                continue;
            await AutoActivateGroupAsync(group, today, ct);
        }
    }

    public async Task ConfirmActiveAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await ActivateGroupInternalAsync(groupId, currentUserId, ct);
    }

    public async Task ActivateByModeratorAsync(Guid groupId, Guid moderatorId, string? reason, CancellationToken ct)
    {
        var explanation = RequireLifecycleReason(reason);
        var activeCount = await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (status != "recruiting")
                throw new ConflictException("Chỉ nhóm đang tuyển thành viên mới được kích hoạt.");

            var detail = await queries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            var semester = await semesterQueries.GetByIdAsync(detail.SemesterId, ct);
            if (semester is null || DateOnly.FromDateTime(DateTime.UtcNow) > semester.EndDate)
                throw new ConflictException("Học kỳ của nhóm đã kết thúc hoặc không tồn tại.");

            var readiness = await EvaluateActivationReadinessAsync(detail, ct);
            if (!readiness.Ready)
                throw new ConflictException(readiness.ErrorMessage ?? "Nhóm chưa đủ điều kiện kích hoạt.");

            await ActivateAndCloseRecruitmentAsync(groupId, ct);
            return detail.CurrentMembers;
        }, ct);

        await LogLifecycleOverrideAsync(groupId, moderatorId, "GROUP_ACTIVATED_BY_MODERATOR",
            "Điều phối viên kích hoạt nhóm.", new { reason = explanation, previousStatus = "recruiting", status = "active", activeCount },
            "active", "activated_by_moderator", ct);
    }

    public async Task CloseByModeratorAsync(Guid groupId, Guid moderatorId, string? reason, CancellationToken ct)
    {
        var explanation = RequireLifecycleReason(reason);
        var previousStatus = await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (status is not ("active" or "pending_close"))
                throw new ConflictException("Chỉ nhóm đang hoạt động hoặc đang chờ đóng mới được đóng thay mentor.");

            await repo.CloseGroupAsync(groupId, ct);
            await postRepo.CloseAllOpenPostsForGroupAsync(groupId, ct);
            return status;
        }, ct);

        await LogLifecycleOverrideAsync(groupId, moderatorId, "GROUP_CLOSED_BY_MODERATOR",
            "Điều phối viên đóng nhóm thay mentor.", new { reason = explanation, previousStatus, status = "closed" },
            "closed", "closed_by_moderator", ct);
    }

    private async Task LogLifecycleOverrideAsync(Guid groupId, Guid moderatorId, string action, string message,
        object metadata, string status, string statusAction, CancellationToken ct)
    {
        await LogAsync(new ActivityLogCreateRequest(moderatorId, "group", action)
        {
            GroupId = groupId,
            EntityId = groupId,
            Message = message,
            Metadata = metadata,
            NotifyGroup = true
        }, ct);

        var participants = await groupAccess.ListParticipantUserIdsAsync(groupId, ct);
        foreach (var userId in participants)
            await groupStatusNotifier.NotifyGroupStatusAsync(groupId, userId, status, statusAction, ct);
    }

    private static string RequireLifecycleReason(string? reason)
        => string.IsNullOrWhiteSpace(reason) ? throw new BadRequestException("Vui lòng nhập lý do can thiệp.") : reason.Trim();

    public async Task RequestCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        var mentor = await unitOfWork.ExecuteAsync<GroupMentorDto?>(async () =>
        {
            await repo.LockGroupStatusAsync(groupId, ct);
            var isLeader = await queries.IsLeaderAsync(groupId, currentUserId, ct);
            if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");

            var detail = await queries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (detail.Status is "closed" or "pending_close")
                return null;
            if (!string.Equals(detail.Status, "active", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Nhóm phải đang hoạt động mới được yêu cầu đóng.");

            var mentor = await queries.GetMentorAsync(groupId, ct);
            if (mentor is null)
                throw new ConflictException("Nhóm chưa được phân công mentor.");
            if (!detail.TopicId.HasValue)
                throw new ConflictException("Nhóm chưa chọn đề tài.");
            await repo.SetStatusAsync(groupId, "pending_close", ct);
            return mentor;
        }, ct);
        if (mentor is null)
            return;

        await LogAsync(new ActivityLogCreateRequest(currentUserId, "group", "GROUP_CLOSE_REQUESTED")
        {
            GroupId = groupId,
            EntityId = groupId,
            Message = "Trưởng nhóm yêu cầu đóng nhóm."
        }, ct);

        await NotifyCloseStatusAsync(groupId, mentor.UserId, "pending_close", "close_requested", ct);
        await NotifyCloseStatusToLeadersAsync(groupId, "pending_close", "close_requested", ct);
    }

    public async Task ConfirmCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(groupId, ct);
            if (!await queries.IsMentorAsync(groupId, currentUserId, ct))
                throw new ForbiddenException("Chỉ mentor mới được thực hiện.");
            if (status is null)
                throw new NotFoundException("Không tìm thấy nhóm.");
            if (status != "pending_close")
                throw new ConflictException("Nhóm không ở trạng thái chờ đóng.");

            await repo.CloseGroupAsync(groupId, ct);
            await postRepo.CloseAllOpenPostsForGroupAsync(groupId, ct);
        }, ct);
        await LogAsync(new ActivityLogCreateRequest(currentUserId, "group", "GROUP_CLOSED_BY_MENTOR")
        {
            GroupId = groupId,
            EntityId = groupId,
            Message = "Mentor xác nhận và đóng nhóm."
        }, ct);

        await NotifyCloseStatusAsync(groupId, currentUserId, "closed", "close_confirmed", ct);
        await NotifyCloseStatusToLeadersAsync(groupId, "closed", "close_confirmed", ct);
    }

    public async Task RejectCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await unitOfWork.ExecuteAsync(async () =>
        {
            await repo.LockGroupStatusAsync(groupId, ct);
            var isMentor = await queries.IsMentorAsync(groupId, currentUserId, ct);
            if (!isMentor)
                throw new ForbiddenException("Chỉ mentor mới được thực hiện.");

            var detail = await queries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (!string.Equals(detail.Status, "pending_close", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Nhóm không ở trạng thái chờ đóng.");

            await repo.SetStatusAsync(groupId, "active", ct);
        }, ct);
        await LogAsync(new ActivityLogCreateRequest(currentUserId, "group", "GROUP_CLOSE_REJECTED")
        {
            GroupId = groupId,
            EntityId = groupId,
            Message = "Mentor từ chối yêu cầu đóng nhóm."
        }, ct);

        await NotifyCloseStatusAsync(groupId, currentUserId, "active", "close_rejected", ct);
        await NotifyCloseStatusToLeadersAsync(groupId, "active", "close_rejected", ct);
    }

    private Task NotifyCloseStatusAsync(Guid groupId, Guid userId, string status, string action, CancellationToken ct)
        => groupStatusNotifier.NotifyGroupStatusAsync(groupId, userId, status, action, ct);

    private async Task NotifyCloseStatusToLeadersAsync(Guid groupId, string status, string action, CancellationToken ct)
    {
        var members = await queries.ListActiveMembersAsync(groupId, ct);
        var leaderIds = members
            .Where(m => string.Equals(m.Role, "leader", StringComparison.OrdinalIgnoreCase))
            .Select(m => m.UserId)
            .Distinct()
            .ToList();
        foreach (var leaderId in leaderIds)
        {
            await groupStatusNotifier.NotifyGroupStatusAsync(groupId, leaderId, status, action, ct);
        }
    }

    private sealed record ActivationReadinessResult(bool Ready, string? ErrorMessage);

    private async Task<ActivationReadinessResult> EvaluateActivationReadinessAsync(GroupDetailDto detail, CancellationToken ct)
    {
        if (!detail.TopicId.HasValue)
            return new ActivationReadinessResult(false, "Nhóm phải chọn đề tài và mentor trước khi xác nhận.");
        var mentor = await queries.GetMentorAsync(detail.Id, ct);
        if (mentor is null)
            return new ActivationReadinessResult(false, "Mentor chưa xác nhận nhóm này.");
        var (maxMembers, activeCount) = await queries.GetGroupCapacityAsync(detail.Id, ct);
        // Đạt sĩ số tối thiểu của học kỳ là kích hoạt được; không cần đủ sĩ số tối đa.
        var policy = await GetSemesterPolicyAsync(detail.SemesterId, ct);
        var minimum = Math.Min(policy?.DesiredGroupSizeMin ?? maxMembers, maxMembers);
        if (activeCount < minimum)
            return new ActivationReadinessResult(false, $"Cần ít nhất {minimum} thành viên để kích hoạt nhóm. Hiện có {activeCount}.");
        return new ActivationReadinessResult(true, null);
    }

    private async Task AutoActivateGroupAsync(GroupSummaryDto group, DateOnly today, CancellationToken ct)
    {
        if (group.Status != "recruiting" || group.Topic is null || group.Mentor is null)
            return;

        var policy = await GetSemesterPolicyAsync(group.Semester.SemesterId, ct);
        if (policy is not null && today > policy.TeamSelfSelectEnd && group.CurrentMembers >= Math.Min(policy.DesiredGroupSizeMin, group.MaxMembers))
            await ActivateGroupInternalAsync(group.Id, null, ct);
    }

    /// <summary>Kích hoạt nhóm. Không có người thực hiện nghĩa là tự kích hoạt khi hết hạn lập nhóm.</summary>
    private async Task<bool> ActivateGroupInternalAsync(Guid groupId, Guid? leaderUserId, CancellationToken ct)
    {
        var activated = await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(groupId, ct);
            if (leaderUserId is Guid leaderId && !await queries.IsLeaderAsync(groupId, leaderId, ct))
                throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
            if (string.Equals(status, "active", StringComparison.OrdinalIgnoreCase))
                return false;

            if (!string.Equals(status, "recruiting", StringComparison.OrdinalIgnoreCase))
            {
                if (leaderUserId.HasValue)
                    throw new ConflictException("Chỉ nhóm đang tuyển thành viên mới được kích hoạt.");
                return false;
            }

            var detail = await queries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            var readiness = await EvaluateActivationReadinessAsync(detail, ct);
            if (!readiness.Ready)
            {
                if (leaderUserId.HasValue)
                    throw new ConflictException(readiness.ErrorMessage ?? "Nhóm chưa đủ điều kiện kích hoạt.");
                return false;
            }

            await ActivateAndCloseRecruitmentAsync(groupId, ct);
            return true;
        }, ct);

        if (!activated)
            return false;

        var confirmedByLeader = leaderUserId.HasValue;
        var resolvedActorId = leaderUserId ?? await TryResolveDefaultActorAsync(groupId, ct);
        if (resolvedActorId.HasValue)
        {
            await LogAsync(new ActivityLogCreateRequest(resolvedActorId.Value, "group",
                confirmedByLeader ? "GROUP_CONFIRMED_ACTIVE" : "GROUP_AUTO_ACTIVATED")
            {
                GroupId = groupId,
                EntityId = groupId,
                Message = confirmedByLeader
                    ? "Trưởng nhóm xác nhận nhóm đã sẵn sàng và kích hoạt nhóm."
                    : "Nhóm được tự động kích hoạt sau khi hết thời gian lập nhóm.",
                Metadata = new { trigger = confirmedByLeader ? "leader_confirmed" : "deadline_auto_activation" }
            }, ct);
        }
        return true;
    }

    private async Task ActivateAndCloseRecruitmentAsync(Guid groupId, CancellationToken ct)
    {
        await repo.SetStatusAsync(groupId, "active", ct);
        await postRepo.CloseAllOpenPostsForGroupAsync(groupId, ct);
    }

    private async Task<SemesterPolicyDto?> GetSemesterPolicyAsync(Guid semesterId, CancellationToken ct)
    {
        if (_semesterPolicyCache.TryGetValue(semesterId, out var cached))
            return cached;
        var policy = await semesterQueries.GetPolicyAsync(semesterId, ct);
        _semesterPolicyCache[semesterId] = policy;
        return policy;
    }

    private async Task<bool> MaybeAutoCloseGroupAsync(GroupSummaryDto group, DateOnly today, CancellationToken ct)
    {
        if (today <= group.Semester.EndDate)
            return false;

        var changed = await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(group.Id, ct);
            if (status is null or "closed")
                return false;
            await repo.CloseGroupAsync(group.Id, ct);
            await postRepo.CloseAllOpenPostsForGroupAsync(group.Id, ct);
            return true;
        }, ct);
        if (!changed)
            return true;

        var actorId = await TryResolveDefaultActorAsync(group.Id, ct);
        if (actorId.HasValue)
        {
            await LogAsync(new ActivityLogCreateRequest(actorId.Value, "group", "GROUP_AUTO_CLOSED")
            {
                GroupId = group.Id,
                EntityId = group.Id,
                Message = "Nhóm được tự động đóng khi học kỳ kết thúc.",
                Metadata = new { reason = "semester_end" }
            }, ct);
        }
        return true;
    }

    private async Task<Guid?> TryResolveDefaultActorAsync(Guid groupId, CancellationToken ct)
    {
        var members = await queries.ListActiveMembersAsync(groupId, ct);
        var leader = members.FirstOrDefault(m => string.Equals(m.Role, "leader", StringComparison.OrdinalIgnoreCase));
        if (leader is not null)
            return leader.UserId;
        if (members.Count > 0)
            return members[0].UserId;
        var mentor = await queries.GetMentorAsync(groupId, ct);
        return mentor?.UserId;
    }
}
