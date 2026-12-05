using System.Text.Json;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Posts.Dtos;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Groups.Services;

public sealed class GroupService(
    IGroupRepository repo,
    IGroupAccessQueries groupAccess,
    IGroupReadOnlyQueries queries,
    IUserReadOnlyQueries userQueries,
    IRecruitmentPostRepository postRepo,
    IActivityLogService activityLogService,
    ISemesterReadOnlyQueries semesterQueries,
    IGroupStatusNotifier groupStatusNotifier,
    IStudentSemesterReadOnlyQueries studentSemesterQueries,
    ITopicReadOnlyQueries topicQueries,
    IUnitOfWork unitOfWork) : IGroupService
{
    private readonly Dictionary<Guid, SemesterPolicyDto?> _semesterPolicyCache = new();
    private readonly Dictionary<Guid, SemesterDetailDto?> _semesterDetailCache = new();

    public async Task<Guid> CreateGroupAsync(Guid creatorUserId, CreateGroupRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            throw new BadRequestException("Vui lòng nhập tên nhóm.");
        var normalizedName = req.Name.Trim();
        var semesterId = await studentSemesterQueries.GetCurrentSemesterIdAsync(creatorUserId, ct)
            ?? throw new ConflictException("Bạn chưa thuộc học kỳ hiện tại nào.");

        var policy = await semesterQueries.GetPolicyAsync(semesterId, ct);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (policy is null || today < policy.TeamSelfSelectStart || today > policy.TeamSelfSelectEnd)
            throw new ConflictException("Đã hết thời gian lập nhóm.");

        var nameExists = await queries.GroupNameExistsAsync(semesterId, normalizedName, null, ct);
        if (nameExists)
            throw new ConflictException("Tên nhóm đã tồn tại trong học kỳ này.");

        var (minSize, maxSize) = await queries.GetGroupSizePolicyAsync(semesterId, ct);
        if (req.MaxMembers < minSize || req.MaxMembers > maxSize)
            throw new BadRequestException($"Số thành viên phải từ {minSize} đến {maxSize} trong học kỳ này.");

        var hasActive = await queries.HasActiveMembershipInSemesterAsync(creatorUserId, semesterId, ct);
        if (hasActive)
            throw new ConflictException("Người dùng đã tham gia hoặc đang chờ vào một nhóm trong học kỳ này.");

        var creator = await userQueries.GetAdminDetailAsync(creatorUserId, ct)
            ?? throw new ConflictException("Không tìm thấy người dùng.");
        var majorId = creator.MajorId;
        if (!majorId.HasValue)
            throw new ConflictException("Người dùng chưa có chuyên ngành.");

        return await unitOfWork.ExecuteAsync(async () =>
        {
            var groupId = await repo.CreateGroupAsync(semesterId, null, majorId, normalizedName, req.Description, req.MaxMembers, null, ct);
            await repo.AddMembershipAsync(groupId, creatorUserId, semesterId, "leader", ct);
            await postRepo.DeleteProfilePostsForUserAsync(creatorUserId, semesterId, ct);
            await postRepo.WithdrawPendingApplicationsForUserInSemesterAsync(creatorUserId, semesterId, ct);
            await LogAsync(new ActivityLogCreateRequest(creatorUserId, "group", "GROUP_CREATED")
            {
                GroupId = groupId,
                EntityId = groupId,
                Message = $"{creator.DisplayName ?? creator.Email} đã tạo nhóm {normalizedName}.",
                Metadata = new { Name = normalizedName, req.MaxMembers }
            }, ct);
            return groupId;
        }, ct);
    }

    public Task<IReadOnlyList<GroupSummaryDto>> ListGroupsAsync(string? status, Guid? majorId, Guid? topicId, CancellationToken ct)
        => queries.ListGroupsAsync(status, majorId, topicId, ct);

    public Task<GroupDetailDto?> GetGroupAsync(Guid id, CancellationToken ct) => queries.GetGroupAsync(id, ct);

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

    public async Task LeaveGroupAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var detail = await queries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (string.Equals(detail.Status, "active", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Không thể rời nhóm đang hoạt động.");

        var isLeader = await queries.IsLeaderAsync(groupId, userId, ct);
        if (isLeader)
        {
            if (detail.TopicId.HasValue)
            {
                var confirmedMentor = await queries.GetMentorAsync(groupId, ct);
                if (confirmedMentor is not null)
                    throw new ConflictException("Trưởng nhóm không thể rời nhóm sau khi mentor đã xác nhận. Hãy chuyển quyền trưởng nhóm trước.");
            }
            var (_, activeCount) = await queries.GetGroupCapacityAsync(groupId, ct);
            if (activeCount > 1)
                throw new ConflictException("Hãy chuyển quyền trưởng nhóm trước khi rời nhóm.");
        }

        await unitOfWork.ExecuteAsync(async () =>
        {
            if (!await repo.LockMembershipUserAsync(userId, ct))
                throw new NotFoundException("Không tìm thấy sinh viên.");
            var status = await repo.LockGroupStatusAsync(groupId, ct);
            if (status is "active" or "pending_close" || !await repo.LeaveGroupAsync(groupId, userId, ct))
                throw new ConflictException("Không thể rời nhóm ở trạng thái hiện tại.");
        }, ct);

        await groupStatusNotifier.RevokeGroupAccessAsync(groupId, [userId], ct);
        await LogAsync(new ActivityLogCreateRequest(userId, "group", "GROUP_MEMBER_LEFT")
        {
            GroupId = groupId,
            NotifyGroup = true,
            EntityId = groupId,
            TargetUserId = userId,
            Message = "Thành viên đã rời nhóm."
        }, ct);
        await WarnIfBelowMinimumAsync(groupId, userId, ct);
    }

    public async Task ConfirmActiveAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await ActivateGroupInternalAsync(groupId, currentUserId, ct);
    }

    public async Task<IReadOnlyList<MyGroupViewDto>> ListMyGroupsAsync(Guid currentUserId, Guid? semesterId, CancellationToken ct)
    {
        var groups = await queries.ListMyGroupsAsync(currentUserId, semesterId, ct);
        var views = new List<MyGroupViewDto>(groups.Count);
        foreach (var group in groups)
        {
            var semester = await GetSemesterViewAsync(group.SemesterId, ct);
            var detail = await GetGroupAsync(group.GroupId, ct);
            var major = await GetMajorViewAsync(detail?.MajorId, ct);

            PostTopicDto? topic = null;
            if (detail?.TopicId is Guid topicId && await topicQueries.GetByIdAsync(topicId, ct) is { } found)
            {
                topic = new PostTopicDto(found.TopicId, found.SemesterId, found.MajorId, found.Title,
                    found.Description, found.Status, found.CreatedById, found.CreatedAt);
            }

            var mentors = await queries.GetMentorsAsync(group.GroupId, ct);
            var (leader, members) = SplitLeader(await ListActiveMembersAsync(group.GroupId, ct));

            views.Add(new MyGroupViewDto(
                group.GroupId, group.Name, detail?.Description, group.Status, group.MaxMembers, group.CurrentMembers,
                group.Role, detail?.Skills, detail?.MentorIds, semester, major, topic,
                mentors.FirstOrDefault(), mentors, leader, members));
        }
        return views;
    }

    public async Task<GroupDetailViewDto> GetDetailViewAsync(Guid groupId, CancellationToken ct)
    {
        var group = await queries.GetGroupAsync(groupId, ct)
            ?? throw new NotFoundException("Không tìm thấy nhóm.");
        var (leader, members) = SplitLeader(await ListActiveMembersAsync(groupId, ct));
        var semester = await GetSemesterViewAsync(group.SemesterId, ct);
        var major = await GetMajorViewAsync(group.MajorId, ct);

        PostTopicDtoDetail? topic = null;
        if (group.TopicId is Guid topicId && await queries.GetTopicAsync(topicId, ct) is { } found)
            topic = new PostTopicDtoDetail(found.TopicId, found.Title, found.Description, found.Status, found.CreatedBy, found.CreatedAt);

        var mentors = await queries.GetMentorsAsync(groupId, ct);

        return new GroupDetailViewDto(
            group.Id, group.Name, group.Description, group.Status, group.MaxMembers, group.CurrentMembers,
            group.Skills, semester, major, topic, mentors.FirstOrDefault(), mentors, leader, members);
    }

    private async Task<PostSemesterDto?> GetSemesterViewAsync(Guid semesterId, CancellationToken ct)
        => semesterId != Guid.Empty && await queries.GetSemesterAsync(semesterId, ct) is { } s
            ? new PostSemesterDto(s.SemesterId, s.Season, s.Year, s.StartDate, s.EndDate, s.IsActive)
            : null;

    private async Task<PostMajorDto?> GetMajorViewAsync(Guid? majorId, CancellationToken ct)
        => majorId.HasValue && await queries.GetMajorAsync(majorId.Value, ct) is { } m
            ? new PostMajorDto(m.MajorId, m.MajorName)
            : null;

    private static (GroupMemberDto? Leader, IReadOnlyList<GroupMemberDto> Members) SplitLeader(IReadOnlyList<GroupMemberDto> all)
    {
        static bool IsLeader(GroupMemberDto member) => string.Equals(member.Role, "leader", StringComparison.OrdinalIgnoreCase);
        return (all.FirstOrDefault(IsLeader), all.Where(m => !IsLeader(m)).ToList());
    }

    public Task<IReadOnlyList<GroupMemberDto>> ListActiveMembersAsync(Guid groupId, CancellationToken ct)
        => queries.ListActiveMembersAsync(groupId, ct);

    public async Task ActivateByModeratorAsync(Guid groupId, Guid moderatorId, string? reason, CancellationToken ct)
    {
        var explanation = RequireLifecycleReason(reason);
        var activeCount = await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (status != "recruiting")
                throw new ConflictException("Chỉ nhóm đang tuyển thành viên mới được kích hoạt.");

            var detail = await queries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            var semester = await GetSemesterDetailAsync(detail.SemesterId, ct);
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

    public async Task TransferLeadershipAsync(Guid groupId, Guid currentUserId, Guid newLeaderUserId, CancellationToken ct)
    {
        var isLeader = await queries.IsLeaderAsync(groupId, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        await repo.TransferLeadershipAsync(groupId, currentUserId, newLeaderUserId, ct);
        await LogAsync(new ActivityLogCreateRequest(currentUserId, "group", "GROUP_LEADER_CHANGED")
        {
            GroupId = groupId,
            NotifyGroup = true,
            EntityId = groupId,
            TargetUserId = newLeaderUserId,
            Metadata = new { previousLeaderId = currentUserId, newLeaderId = newLeaderUserId }
        }, ct);
    }

    public Task<UserGroupCheckDto> CheckUserGroupAsync(Guid targetUserId, Guid? semesterId, bool includePending, CancellationToken ct)
        => queries.CheckUserGroupAsync(targetUserId, semesterId, includePending, ct);

    public async Task UpdateGroupAsync(Guid groupId, Guid currentUserId, UpdateGroupRequest req, CancellationToken ct)
    {
        await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(groupId, ct)
                ?? throw new NotFoundException("Không tìm thấy nhóm.");
            var detail = await queries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (!await queries.IsLeaderAsync(groupId, currentUserId, ct))
                throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
            if (string.Equals(status, "closed", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Nhóm đã đóng. Không thể chỉnh sửa thông tin nhóm.");

            var name = req.Name?.Trim();
            if (!string.IsNullOrWhiteSpace(name) && await queries.GroupNameExistsAsync(detail.SemesterId, name, groupId, ct))
                throw new ConflictException("Tên nhóm đã tồn tại trong học kỳ này.");

            int? maxMembers = null;
            if (req.MaxMembers is int requestedMax && requestedMax != detail.MaxMembers)
            {
                if (!string.Equals(status, "recruiting", StringComparison.OrdinalIgnoreCase))
                    throw new ConflictException("Chỉ được đổi số thành viên tối đa khi nhóm đang tuyển thành viên.");

                var (_, activeCount) = await queries.GetGroupCapacityAsync(groupId, ct);
                var (minSize, maxSize) = await queries.GetGroupSizePolicyAsync(detail.SemesterId, ct);
                if (requestedMax < minSize || requestedMax > maxSize)
                    throw new ConflictException($"Số thành viên phải từ {minSize} đến {maxSize} trong học kỳ này.");
                if (requestedMax < activeCount)
                    throw new ConflictException($"Số thành viên tối đa không được nhỏ hơn số thành viên hiện tại ({activeCount}).");

                maxMembers = requestedMax;
            }

            var skillsJson = req.Skills is null ? null : SerializeSkills(req.Skills);
            await repo.UpdateGroupAsync(groupId, name, req.Description, maxMembers, null, null, skillsJson, ct);
        }, ct);
    }
    public async Task ForceRemoveMemberAsync(Guid groupId, Guid leaderUserId, Guid targetUserId, CancellationToken ct)
    {
        var isLeader = await queries.IsLeaderAsync(groupId, leaderUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        if (leaderUserId == targetUserId)
            throw new ConflictException("Bạn không thể tự xóa chính mình. Hãy rời nhóm hoặc chuyển quyền trưởng nhóm.");

        var targetIsLeader = await queries.IsLeaderAsync(groupId, targetUserId, ct);
        if (targetIsLeader)
            throw new ConflictException("Không thể xóa trưởng nhóm. Hãy chuyển quyền trưởng nhóm trước.");

        // Kiểm tra lại trạng thái sau khi khóa nhóm: nhóm có thể vừa được kích hoạt hoặc gửi yêu cầu đóng.
        await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await repo.LockGroupStatusAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (status is "active" or "pending_close" or "closed")
                throw new ConflictException("Chỉ loại được thành viên khi nhóm đang tuyển thành viên.");
            if (!await repo.LeaveGroupAsync(groupId, targetUserId, ct, removed: true))
                throw new NotFoundException("Không tìm thấy thành viên.");
        }, ct);

        await groupStatusNotifier.RevokeGroupAccessAsync(groupId, [targetUserId], ct);
        await LogAsync(new ActivityLogCreateRequest(leaderUserId, "group", "GROUP_MEMBER_REMOVED")
        {
            GroupId = groupId,
            NotifyGroup = true,
            EntityId = groupId,
            TargetUserId = targetUserId,
            Message = "Trưởng nhóm đã xóa một thành viên khỏi nhóm."
        }, ct);
        await WarnIfBelowMinimumAsync(groupId, leaderUserId, ct);
    }

    /// <summary>
    /// M3.5: nhóm đã giữ đề tài mà tụt dưới sĩ số tối thiểu thì báo chuông cho trưởng nhóm.
    /// Moderator thấy nhóm này ở trang giám sát và việc cần làm (UnderstaffedWithTopic).
    /// </summary>
    private async Task WarnIfBelowMinimumAsync(Guid groupId, Guid actorId, CancellationToken ct)
    {
        var detail = await queries.GetGroupAsync(groupId, ct);
        if (detail is null || !detail.TopicId.HasValue || !string.Equals(detail.Status, "recruiting", StringComparison.OrdinalIgnoreCase))
            return;
        var (maxMembers, activeCount) = await queries.GetGroupCapacityAsync(groupId, ct);
        var policy = await GetSemesterPolicyAsync(detail.SemesterId, ct);
        var minimum = Math.Min(policy?.DesiredGroupSizeMin ?? maxMembers, maxMembers);
        if (activeCount >= minimum)
            return;

        var leader = (await queries.ListActiveMembersAsync(groupId, ct))
            .FirstOrDefault(m => string.Equals(m.Role, "leader", StringComparison.OrdinalIgnoreCase));
        if (leader is null)
            return;
        await LogAsync(new ActivityLogCreateRequest(actorId, "group", "GROUP_BELOW_MINIMUM")
        {
            GroupId = groupId,
            EntityId = groupId,
            Message = $"Nhóm đã có đề tài nhưng chỉ còn {activeCount}/{minimum} thành viên tối thiểu. Hãy tuyển thêm người.",
            Metadata = new { activeCount, minimum },
            NotifyUserIds = [leader.UserId]
        }, ct);
    }
    public async Task<IReadOnlyList<GroupMemberRoleDto>> ListMemberRolesAsync(Guid groupId, Guid currentUserId, Guid memberUserId, CancellationToken ct)
    {
        var isLeader = await queries.IsLeaderAsync(groupId, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        return await repo.ListMemberRolesAsync(groupId, memberUserId, ct);
    }

    public async Task AddMemberRoleAsync(Guid groupId, Guid currentUserId, Guid memberUserId, string roleName, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(roleName))
            throw new BadRequestException("Vui lòng cung cấp roleName.");

        var isLeader = await queries.IsLeaderAsync(groupId, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");

        await repo.AddMemberRoleAsync(groupId, memberUserId, currentUserId, roleName, ct);
    }

    public async Task RemoveMemberRoleAsync(Guid groupId, Guid currentUserId, Guid memberUserId, string roleName, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(roleName))
            throw new BadRequestException("Vui lòng cung cấp roleName.");

        var isLeader = await queries.IsLeaderAsync(groupId, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");

        await repo.RemoveMemberRoleAsync(groupId, memberUserId, roleName, ct);
    }

    public async Task ReplaceMemberRolesAsync(Guid groupId, Guid currentUserId, Guid memberUserId, IReadOnlyCollection<string> roles, CancellationToken ct)
    {
        var isLeader = await queries.IsLeaderAsync(groupId, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");

        await repo.ReplaceMemberRolesAsync(groupId, memberUserId, currentUserId, roles, ct);
    }

    private static string SerializeSkills(IEnumerable<string> skills)
        => JsonSerializer.Serialize(skills
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(s => s, StringComparer.OrdinalIgnoreCase)
            .ToList());

    private Task LogAsync(ActivityLogCreateRequest request, CancellationToken ct)
        => activityLogService.LogAsync(request, ct);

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

    private async Task<SemesterDetailDto?> GetSemesterDetailAsync(Guid semesterId, CancellationToken ct)
    {
        if (_semesterDetailCache.TryGetValue(semesterId, out var cached))
            return cached;
        var detail = await semesterQueries.GetByIdAsync(semesterId, ct);
        _semesterDetailCache[semesterId] = detail;
        return detail;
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
