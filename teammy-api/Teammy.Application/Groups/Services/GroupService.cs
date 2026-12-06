using System.Text.Json;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Posts.Dtos;

namespace Teammy.Application.Groups.Services;

public sealed class GroupService(
    IGroupRepository repo,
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
        var policy = await semesterQueries.GetPolicyAsync(detail.SemesterId, ct);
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
}
