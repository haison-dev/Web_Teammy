using Teammy.Application.Common.Exceptions;
using System.Text.Json;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Groups.Services;
using Teammy.Application.Invitations.Dtos;
using Teammy.Application.Matching;
using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Posts.Dtos;
using Teammy.Application.Moderation.Services;

namespace Teammy.Application.Posts.Services;

public sealed class RecruitmentPostService(
    IRecruitmentPostRepository repo,
    IRecruitmentPostReadOnlyQueries queries,
    IGroupReadOnlyQueries groupQueries,
    IGroupRepository groups,
    IForumModerationService moderation,
    IGroupMembershipService membership,
    IInvitationRepository invitationRepo,
    ISemesterReadOnlyQueries semesterQueries,
    IInvitationNotifier invitationNotifier,
    IForumNotifier forumNotifier,
    IActivityLogService activityLog,
    ILogger<RecruitmentPostService> logger,
    IUserReadOnlyQueries userQueries,
    IMatchingQueries matching,
    IUnitOfWork unitOfWork) : IRecruitmentPostService
{
    public async Task<Guid> CreateAsync(Guid currentUserId, CreateRecruitmentPostRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Title)) throw new BadRequestException("Vui lòng nhập tiêu đề.");
        var (maxMembers, activeCount) = await groupQueries.GetGroupCapacityAsync(req.GroupId, ct);
        if (activeCount >= maxMembers) throw new ConflictException("Nhóm đã đủ thành viên.");

        var detail = await groupQueries.GetGroupAsync(req.GroupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        var isLeader = await groupQueries.IsLeaderAsync(req.GroupId, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        if (string.Equals(detail.Status, "closed", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Nhóm đã đóng không được tạo bài tuyển thành viên.");

        var semesterId = detail.SemesterId;
        var policy = await semesterQueries.GetPolicyAsync(semesterId, ct);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (policy is null || today < policy.TeamSelfSelectStart || today > policy.TeamSelfSelectEnd)
            throw new ConflictException("Đã hết thời gian đăng bài tuyển thành viên.");
        if (req.MajorId.HasValue && req.MajorId != detail.MajorId)
            throw new BadRequestException("Chuyên ngành của bài tuyển phải trùng với chuyên ngành của nhóm.");

        var targetMajorId = detail.MajorId;
        if (req.ExpiresAt is not DateTime rawExpiresAt)
            throw new BadRequestException("Vui lòng nhập thời hạn nhận đơn (ExpiresAt).");
        var expiresAt = UtcTime.ToUtc(rawExpiresAt);
        if (expiresAt <= DateTime.UtcNow)
            throw new BadRequestException("Thời hạn phải ở tương lai.");
        var requiredSkillsJson = SerializeSkills(req.RequiredSkills);
        // Kiểm tra cấp độ và trọng số trước khi mở transaction.
        var skillSpecsJson = SkillData.SerializeSpecs(SkillData.ParseTokens(requiredSkillsJson), req.RequiredSkillSpecs);

        var content = await moderation.CheckPostAsync(currentUserId, semesterId, null, ct,
            req.Title, req.Description, req.PositionNeeded, requiredSkillsJson);

        // Mỗi nhóm chỉ có một bài đang mở: đóng bài cũ và tạo bài mới cùng lúc.
        var postId = await unitOfWork.ExecuteAsync(async () =>
        {
            var status = await groups.LockGroupStatusAsync(req.GroupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            if (status == "closed")
                throw new ConflictException("Nhóm đã đóng không được tạo bài tuyển thành viên.");

            await repo.CloseAllOpenPostsForGroupAsync(req.GroupId, ct);
            var createdId = await repo.CreateRecruitmentPostAsync(
                semesterId,
                postType: "group_hiring",
                groupId: req.GroupId,
                userId: null,
                targetMajorId,
                req.Title,
                req.Description,
                req.PositionNeeded,
                requiredSkillsJson,
                expiresAt,
                ct);
            if (skillSpecsJson is not null)
                await repo.SetRequiredSkillSpecsAsync(createdId, skillSpecsJson, ct);
            return createdId;
        }, ct);

        await moderation.FlagPostAsync(content, currentUserId, semesterId, postId, ct);
        await forumNotifier.TryNotifyAsync(new ForumChangeDto("recruitment", postId, "created", currentUserId), logger, ct);
        await LogGroupActivityAsync(currentUserId, req.GroupId, "RECRUITMENT_POST_CREATED", postId, $"đã đăng bài tuyển thành viên '{req.Title.Trim()}'.", ct);
        return postId;
    }

    // Giao diện luôn hiển thị học kỳ, nhóm và chuyên ngành của bài đăng.
    private const ExpandOptions ViewParts = ExpandOptions.Semester | ExpandOptions.Group | ExpandOptions.Major;

    public async Task<IReadOnlyList<RecruitmentPostViewDto<RecruitmentPostGroupDto>>> ListAsync(string? skills, Guid? majorId, string? status, Guid? currentUserId, CancellationToken ct)
    {
        var items = await queries.ListAsync(null, majorId, status, ViewParts, currentUserId, ct);
        return await ToViewsAsync(FilterBySkills(items, skills).Where(x => x.GroupId != null), ct);
    }

    public async Task<IReadOnlyList<RecruitmentPostViewDto<RecruitmentPostGroupDto>>> ListByGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        _ = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        var isMember = await groupQueries.IsActiveMemberAsync(groupId, currentUserId, ct);
        if (!isMember) throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
        return await ToViewsAsync(await queries.ListByGroupAsync(groupId, ViewParts, currentUserId, ct), ct);
    }

    public async Task<RecruitmentPostViewDto<RecruitmentPostGroupDto>> GetAsync(Guid id, Guid? currentUserId, CancellationToken ct)
    {
        var d = await queries.GetAsync(id, ViewParts, currentUserId, ct);
        if (d is null || d.GroupId is null || (d.Status == "removed" && (currentUserId is not Guid userId
            || !await groupQueries.IsLeaderAsync(d.GroupId.Value, userId, ct))))
            throw new NotFoundException("Không tìm thấy bài tuyển thành viên.");

        var (leader, members) = await GetLeaderAndMembersAsync(d.GroupId, ct);
        return new RecruitmentPostViewDto<RecruitmentPostGroupDto>(
            d.Id, d.Type, d.Status, d.Title, d.Description, d.PositionNeeded, d.RequiredSkills, d.CreatedAt,
            d.ApplicationDeadline, d.CurrentMembers, d.ApplicationsCount, d.HasApplied, d.MyApplicationId,
            d.MyApplicationStatus, d.Semester, d.Group?.Mentor, ToGroupView(d.Group, leader, members),
            d.Major ?? d.Group?.Major, d.Group?.Topic, d.Group?.Topic?.Title);
    }

    public async Task<IReadOnlyList<RecruitmentPostViewDto<AppliedPostGroupDto>>> ListAppliedByUserAsync(Guid currentUserId, CancellationToken ct)
    {
        var items = await queries.ListAppliedByUserAsync(currentUserId, ViewParts, ct);
        var views = new List<RecruitmentPostViewDto<AppliedPostGroupDto>>();
        var byGroup = await groupQueries.ListActiveMembersByGroupAsync(items.Where(p => p.GroupId.HasValue)
            .Select(p => p.GroupId!.Value).Distinct().ToArray(), ct);
        foreach (var d in items.Where(x => x.GroupId != null))
        {
            var members = byGroup[d.GroupId!.Value];
            var leaderId = members.FirstOrDefault(IsLeader)?.UserId;
            var group = d.Group is not { } g
                ? null
                : new AppliedPostGroupDto(g.GroupId, g.SemesterId, g.MentorId, g.Name, g.Description, g.Status,
                    g.MaxMembers, g.MajorId, g.TopicId, g.CreatedAt, g.UpdatedAt,
                    members.Select(m => m.UserId).ToArray(), leaderId, g.Mentor);

            views.Add(new RecruitmentPostViewDto<AppliedPostGroupDto>(
                d.Id, d.Type, d.Status, d.Title, d.Description, d.PositionNeeded, d.RequiredSkills, d.CreatedAt,
                d.ApplicationDeadline, d.CurrentMembers, d.ApplicationsCount, d.HasApplied, d.MyApplicationId,
                d.MyApplicationStatus, d.Semester, d.Group?.Mentor, group,
                d.Major ?? d.Group?.Major, d.Group?.Topic, d.Group?.Topic?.Title));
        }
        return views;
    }

    private async Task<IReadOnlyList<RecruitmentPostViewDto<RecruitmentPostGroupDto>>> ToViewsAsync(IEnumerable<RecruitmentPostSummaryDto> posts, CancellationToken ct)
    {
        var views = new List<RecruitmentPostViewDto<RecruitmentPostGroupDto>>();
        var items = posts.ToList();
        var byGroup = await groupQueries.ListActiveMembersByGroupAsync(items.Where(p => p.GroupId.HasValue)
            .Select(p => p.GroupId!.Value).Distinct().ToArray(), ct);
        foreach (var d in items)
        {
            var all = d.GroupId is Guid groupId ? byGroup[groupId] : null;
            var leader = all?.FirstOrDefault(IsLeader);
            var members = all?.Where(m => !IsLeader(m)).ToList();
            views.Add(new RecruitmentPostViewDto<RecruitmentPostGroupDto>(
                d.Id, d.Type, d.Status, d.Title, d.Description, d.PositionNeeded, d.RequiredSkills, d.CreatedAt,
                d.ApplicationDeadline, d.CurrentMembers, d.ApplicationsCount, d.HasApplied, d.MyApplicationId,
                d.MyApplicationStatus, d.Semester, d.Group?.Mentor, ToGroupView(d.Group, leader, members),
                d.Major ?? d.Group?.Major, d.Group?.Topic, d.Group?.Topic?.Title));
        }
        return views;
    }

    private async Task<(GroupMemberDto? Leader, IReadOnlyList<GroupMemberDto>? Members)> GetLeaderAndMembersAsync(Guid? groupId, CancellationToken ct)
    {
        if (groupId is not Guid id)
            return (null, null);

        var all = await groupQueries.ListActiveMembersAsync(id, ct);
        return (all.FirstOrDefault(IsLeader), all.Where(m => !IsLeader(m)).ToList());
    }

    private static bool IsLeader(GroupMemberDto member)
        => string.Equals(member.Role, "leader", StringComparison.OrdinalIgnoreCase);

    private static RecruitmentPostGroupDto? ToGroupView(PostGroupDto? g, GroupMemberDto? leader, IReadOnlyList<GroupMemberDto>? members)
        => g is null
            ? null
            : new RecruitmentPostGroupDto(g.GroupId, g.SemesterId, g.MentorId, g.Name, g.Description, g.Status,
                g.MaxMembers, g.MajorId, g.TopicId, g.CreatedAt, g.UpdatedAt, leader, members, g.Mentor);

    private static IReadOnlyList<RecruitmentPostSummaryDto> FilterBySkills(IReadOnlyList<RecruitmentPostSummaryDto> posts, string? skills)
    {
        if (string.IsNullOrWhiteSpace(skills))
            return posts;

        var tokens = skills
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (tokens.Length == 0)
            return posts;

        bool Contains(string? source, string token)
            => !string.IsNullOrWhiteSpace(source) &&
               source.IndexOf(token, StringComparison.OrdinalIgnoreCase) >= 0;

        bool Matches(RecruitmentPostSummaryDto post)
        {
            foreach (var token in tokens)
            {
                if (Contains(post.Title, token) ||
                    Contains(post.PositionNeeded, token) ||
                    (post.RequiredSkills?.Any(skill => Contains(skill, token)) ?? false))
                {
                    return true;
                }
            }
            return false;
        }

        return posts.Where(Matches).ToList();
    }

    public async Task ApplyAsync(Guid postId, Guid userId, string? message, CancellationToken ct)
    {
        var owner = await queries.GetPostOwnerAsync(postId, ct);
        EnsureGroupPost(owner, throwUnauthorized: false);
        await EnsurePostIsOpenAsync(owner, postId, ct);
        var (maxMembers, activeCount) = await groupQueries.GetGroupCapacityAsync(owner.GroupId!.Value, ct);
        if (activeCount >= maxMembers) throw new ConflictException("Nhóm đã đủ thành viên.");
        await membership.EnsureEligibleAsync(owner.GroupId.Value, userId, ct);
        var existingApp = await queries.FindApplicationByPostAndUserAsync(postId, userId, ct);
        if (existingApp.HasValue)
        {
            var (appId, status) = existingApp.Value;
            if (string.Equals(status, "pending", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException($"Bạn đã ứng tuyển bài đăng này.");
            if (string.Equals(status, "accepted", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException($"Đơn ứng tuyển của bạn đã được chấp nhận.");
            await repo.ReactivateApplicationAsync(appId, status, message, ct);
            await BroadcastRecruitmentApplicationAsync(owner.GroupId.Value, userId, appId, message, ct);
            await invitationNotifier.NotifyGroupPendingAsync(owner.GroupId.Value, ct);
            return;
        }
        var candidateId = await repo.CreateApplicationAsync(postId, userId, null, userId, message, ct);
        await BroadcastRecruitmentApplicationAsync(owner.GroupId.Value, userId, candidateId, message, ct);
        await invitationNotifier.NotifyGroupPendingAsync(owner.GroupId.Value, ct);
    }

    public Task<IReadOnlyList<ApplicationDto>> ListApplicationsAsync(Guid postId, Guid currentUserId, CancellationToken ct)
        => EnsureOwner(postId, currentUserId, ct, () => queries.ListApplicationsAsync(postId, ct));

    public async Task UpdateAsync(Guid postId, Guid currentUserId, UpdateRecruitmentPostRequest req, CancellationToken ct)
    {
        var owner = await EnsureOwnerAndGet(postId, currentUserId, ct);
        if (owner.Status == "removed" || req.Status is not (null or "open" or "closed" or "expired"))
            throw new ConflictException("Không thể chỉnh sửa bài đăng ở trạng thái này.");
        if (req.Status == "open" && owner.Status != "open"
            && await queries.HasOtherOpenGroupPostAsync(owner.GroupId!.Value, postId, ct))
            throw new OpenGroupPostConflictException();

        var content = await moderation.CheckPostAsync(currentUserId, owner.SemesterId, postId, ct,
            req.Title, req.Description, req.PositionNeeded, SerializeSkills(req.RequiredSkills));
        var (replaceSpecs, skillSpecsJson) = await ResolveSkillSpecsAsync(postId, req, ct);
        await unitOfWork.ExecuteAsync(async () =>
        {
            if (req.Status == "open")
                await groups.LockGroupStatusAsync(owner.GroupId!.Value, ct);
            var current = await EnsureOwnerAndGet(postId, currentUserId, ct);
            if (current.Status == "removed")
                throw new ConflictException("Không thể chỉnh sửa bài đăng ở trạng thái này.");

            var requiredSkillsJson = SerializeSkills(req.RequiredSkills);
            DateTime? expiresAt = null;
            if (req.ExpiresAt.HasValue)
            {
                var normalized = UtcTime.ToUtc(req.ExpiresAt.Value);
                if (normalized <= DateTime.UtcNow)
                    throw new BadRequestException("Thời hạn phải ở tương lai.");
                expiresAt = normalized;
            }
            await repo.UpdatePostAsync(postId, req.Title, req.Description, req.PositionNeeded, req.Status, requiredSkillsJson, expiresAt, ct);
            if (replaceSpecs) await repo.SetRequiredSkillSpecsAsync(postId, skillSpecsJson, ct);
        }, ct);
        await moderation.FlagPostAsync(content, currentUserId, owner.SemesterId, postId, ct);
        await forumNotifier.TryNotifyAsync(new ForumChangeDto("recruitment", postId, "updated", currentUserId), logger, ct);
    }

    // Đổi danh sách kỹ năng thì cấu hình cũ không còn đúng nên thay bằng cấu hình mới (hoặc xóa).
    private async Task<(bool Replace, string? Json)> ResolveSkillSpecsAsync(Guid postId, UpdateRecruitmentPostRequest req, CancellationToken ct)
    {
        if (req.RequiredSkills is null && req.RequiredSkillSpecs is null) return (false, null);
        var tokens = req.RequiredSkills is not null
            ? SkillData.ParseTokens(SerializeSkills(req.RequiredSkills))
            : SkillData.ParseTokens((await matching.GetPostRequirementAsync(postId, ct))?.RequiredSkills);
        return (true, SkillData.SerializeSpecs(tokens, req.RequiredSkillSpecs));
    }

    public async Task DeleteAsync(Guid postId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureOwner(postId, currentUserId, ct, () => repo.DeletePostAsync(postId, ct));
        await forumNotifier.TryNotifyAsync(new ForumChangeDto("recruitment", postId, "deleted", currentUserId), logger, ct);
    }

    public async Task AcceptAsync(Guid postId, Guid appId, Guid currentUserId, CancellationToken ct)
    {
        var owner = await EnsureOwnerAndGet(postId, currentUserId, ct);
        var app = await GetPendingApplicationAsync(postId, appId, ct);
        var applicantId = app.ApplicantUserId!.Value;
        var groupId = owner.GroupId!.Value;

        var revoked = await unitOfWork.ExecuteAsync(async () =>
        {
            await membership.AddMemberAsync(groupId, applicantId,
                () => repo.UpdateApplicationStatusAsync(appId, "accepted", ct), ct);
            await repo.DeleteProfilePostsForUserAsync(applicantId, owner.SemesterId, ct);
            await repo.RejectPendingApplicationsForUserInGroupAsync(groupId, applicantId, ct);
            await repo.WithdrawPendingApplicationsForUserInSemesterAsync(applicantId, owner.SemesterId, ct);
            return await invitationRepo.RevokePendingForUserInSemesterAsync(applicantId, owner.SemesterId, null, ct);
        }, ct);

        foreach (var (revokedId, revokedGroupId) in revoked)
        {
            await invitationNotifier.NotifyInvitationStatusAsync(applicantId, revokedId, "revoked", ct);
            await invitationNotifier.NotifyGroupPendingAsync(revokedGroupId, ct);
        }
        await invitationNotifier.NotifyGroupPendingAsync(groupId, ct);
        await forumNotifier.TryNotifyAsync(new ForumChangeDto("recruitment", postId, "accepted", currentUserId), logger, ct);
        await membership.NotifyJoinedAsync(applicantId, groupId, "đã tham gia nhóm qua bài tuyển thành viên.", ct);
    }

    public async Task RejectAsync(Guid postId, Guid appId, Guid currentUserId, CancellationToken ct)
    {
        var owner = await EnsureOwnerAndGet(postId, currentUserId, ct);
        await GetPendingApplicationAsync(postId, appId, ct);

        await repo.UpdateApplicationStatusAsync(appId, "rejected", ct);
        await invitationNotifier.NotifyGroupPendingAsync(owner.GroupId!.Value, ct);
    }

    public async Task WithdrawAsync(Guid postId, Guid appId, Guid currentUserId, CancellationToken ct)
    {
        var owner = await queries.GetPostOwnerAsync(postId, ct);
        EnsureGroupPost(owner, throwUnauthorized: false);

        var existingApp = await queries.FindApplicationByPostAndUserAsync(postId, currentUserId, ct);
        if (!existingApp.HasValue || existingApp.Value.ApplicationId != appId)
            throw new ForbiddenException("Đây không phải đơn ứng tuyển của bạn.");

        var status = existingApp.Value.Status;
        if (!string.Equals(status, "pending", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Đơn ứng tuyển đã được xử lý.");

        await repo.UpdateApplicationStatusAsync(appId, "withdrawn", ct);
    }

    private async Task<T> EnsureOwner<T>(Guid postId, Guid currentUserId, CancellationToken ct, Func<Task<T>> action)
    {
        var owner = await queries.GetPostOwnerAsync(postId, ct);
        EnsureGroupPost(owner);
        var isLeader = await groupQueries.IsLeaderAsync(owner.GroupId!.Value, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        return await action();
    }

    /// <summary>Ghi nhật ký của nhóm và đưa lên chuông thành viên; lỗi ghi nhật ký không làm hỏng thao tác đã lưu.</summary>
    private async Task LogGroupActivityAsync(Guid actorId, Guid groupId, string action, Guid entityId, string message, CancellationToken ct, Guid? targetUserId = null)
    {
        try
        {
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "group", action)
            {
                GroupId = groupId,
                EntityId = entityId,
                TargetUserId = targetUserId,
                Message = message,
                NotifyGroup = true
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không ghi được nhật ký {Action} của nhóm {GroupId}.", action, groupId);
        }
    }

    private async Task EnsureOwner(Guid postId, Guid currentUserId, CancellationToken ct, Func<Task> action)
    {
        var owner = await queries.GetPostOwnerAsync(postId, ct);
        EnsureGroupPost(owner);
        var isLeader = await groupQueries.IsLeaderAsync(owner.GroupId!.Value, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        await action();
    }

    private async Task<(Guid? GroupId, Guid SemesterId, Guid? OwnerUserId, DateTime? ApplicationDeadline, string Status)> EnsureOwnerAndGet(Guid postId, Guid currentUserId, CancellationToken ct)
    {
        var owner = await queries.GetPostOwnerAsync(postId, ct);
        EnsureGroupPost(owner);
        var isLeader = await groupQueries.IsLeaderAsync(owner.GroupId!.Value, currentUserId, ct);
        if (!isLeader) throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");
        return owner;
    }

    private async Task EnsurePostIsOpenAsync((Guid? GroupId, Guid SemesterId, Guid? OwnerUserId, DateTime? ApplicationDeadline, string Status) owner, Guid postId, CancellationToken ct)
    {
        if (!string.Equals(owner.Status, "open", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Bài tuyển thành viên không còn mở.");

        if (owner.ApplicationDeadline.HasValue && owner.ApplicationDeadline.Value <= DateTime.UtcNow)
        {
            await repo.UpdatePostAsync(postId, null, null, null, "expired", null, null, ct);
            throw new ConflictException("Bài tuyển thành viên đã hết hạn.");
        }
    }

    private static void EnsureGroupPost((Guid? GroupId, Guid SemesterId, Guid? OwnerUserId, DateTime? ApplicationDeadline, string Status) owner, bool throwUnauthorized = true)
    {
        if (owner.GroupId is null)
        {
            if (throwUnauthorized)
                throw new ForbiddenException("Đây không phải bài đăng của nhóm.");
            throw new ConflictException("Bài đăng này không nhận đơn ứng tuyển.");
        }
    }

    // Chỉ đơn đang chờ mới được duyệt hoặc từ chối; đơn đã rút, đã xử lý thì giữ nguyên.
    private async Task<ApplicationDto> GetPendingApplicationAsync(Guid postId, Guid applicationId, CancellationToken ct)
    {
        var apps = await queries.ListApplicationsAsync(postId, ct);
        var app = apps.FirstOrDefault(a => a.ApplicationId == applicationId)
            ?? throw new NotFoundException("Không tìm thấy đơn ứng tuyển.");
        if (app.ApplicantUserId is null)
            throw new ConflictException("Đơn ứng tuyển không hợp lệ.");
        if (!string.Equals(app.Status, "pending", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Đơn ứng tuyển đã được xử lý hoặc đã bị rút.");
        return app;
    }

    // Gửi đơn mới tới từng trưởng nhóm kèm tên, ảnh, lời nhắn để chuông thông báo hiển thị được ngay.
    // Trước đây gửi InvitationCreated nên phía client tưởng là lời mời (nút chấp nhận gọi sai API) và không có tên người gửi.
    private async Task BroadcastRecruitmentApplicationAsync(Guid groupId, Guid applicantUserId, Guid applicationId, string? message, CancellationToken ct)
    {
        var leaders = await groupQueries.ListActiveMembersAsync(groupId, ct);
        var leaderIds = leaders
            .Where(m => string.Equals(m.Role, "leader", StringComparison.OrdinalIgnoreCase))
            .Select(m => m.UserId)
            .ToList();
        if (leaderIds.Count == 0) return;

        var group = await groupQueries.GetGroupAsync(groupId, ct);
        var applicant = await userQueries.GetProfileAsync(applicantUserId, ct);
        var dto = new ApplicationRealtimeDto(
            applicationId,
            applicantUserId,
            applicant?.DisplayName ?? "Sinh viên",
            applicant?.Email ?? string.Empty,
            applicant?.AvatarUrl,
            message,
            "pending",
            DateTime.UtcNow);

        foreach (var leaderId in leaderIds)
            await invitationNotifier.NotifyApplicationReceivedAsync(leaderId, groupId, group?.Name, dto, ct);
    }

    private static string? SerializeSkills(List<string>? skills)
    {
        if (skills is null || skills.Count == 0) return null;
        var normalized = skills
            .Select(s => s?.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s!.ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToList();
        if (normalized.Count == 0) return null;
        return JsonSerializer.Serialize(normalized);
    }
}
