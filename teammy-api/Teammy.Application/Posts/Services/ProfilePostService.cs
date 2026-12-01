using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Invitations.Dtos;
using Teammy.Application.Posts.Dtos;

namespace Teammy.Application.Posts.Services;

public sealed class ProfilePostService(
    IRecruitmentPostRepository repo,
    IRecruitmentPostReadOnlyQueries queries,
    IGroupReadOnlyQueries groupQueries,
    IGroupRepository groupRepo,
    IUserReadOnlyQueries userQueries,
    IInvitationRepository invitationRepo,
    IInvitationNotifier invitationNotifier,
    IStudentSemesterReadOnlyQueries studentSemesterQueries,
    ISemesterReadOnlyQueries semesterQueries,
    IUnitOfWork unitOfWork) : IProfilePostService
{
    public async Task<Guid> CreateAsync(Guid currentUserId, CreateProfilePostRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Title)) throw new BadRequestException("Vui lòng nhập tiêu đề.");
        var semesterId = await studentSemesterQueries.GetCurrentSemesterIdAsync(currentUserId, ct)
            ?? throw new ConflictException("Bạn chưa thuộc học kỳ hiện tại nào.");
        var policy = await semesterQueries.GetPolicyAsync(semesterId, ct);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (policy is null || today < policy.TeamSelfSelectStart || today > policy.TeamSelfSelectEnd)
            throw new ConflictException("Đã hết thời gian đăng bài hồ sơ.");
        var membership = await groupQueries.CheckUserGroupAsync(currentUserId, semesterId, includePending: false, ct);
        if (membership.HasGroup)
            throw new ConflictException("Sinh viên đã có nhóm không được tạo bài hồ sơ.");
        var userDetail = await userQueries.GetAdminDetailAsync(currentUserId, ct)
            ?? throw new ConflictException("Không tìm thấy người dùng.");
        var targetMajor = req.MajorId ?? userDetail.MajorId;

        return await repo.CreateRecruitmentPostAsync(
            semesterId,
            postType: "individual",
            groupId: null,
            userId: currentUserId,
            targetMajor,
            req.Title,
            req.Description,
            req.Skills,
            requiredSkillsJson: null,
            applicationDeadline: null,
            ct);
    }

    // Giao diện luôn hiển thị học kỳ, chuyên ngành và tác giả của bài đăng.
    private const ExpandOptions ViewParts = ExpandOptions.Semester | ExpandOptions.Major | ExpandOptions.User;

    public async Task<ProfilePostViewDto> GetAsync(Guid id, Guid? currentUserId, CancellationToken ct)
    {
        var d = await queries.GetProfilePostAsync(id, ViewParts, currentUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài hồ sơ.");

        return new ProfilePostViewDto(
            d.Id, d.Type, d.Status, d.Title, d.Description, d.Skills, d.CreatedAt, d.HasApplied,
            d.MyApplicationId, d.MyApplicationStatus, d.Semester, d.User, d.Major,
            await GetAuthorGroupAsync(d.User?.UserId, d.SemesterId, ct));
    }

    public async Task<IReadOnlyList<ProfilePostViewDto>> ListAsync(string? skills, Guid? majorId, string? status, Guid? currentUserId, CancellationToken ct)
    {
        var items = await queries.ListProfilePostsAsync(skills, majorId, status, ViewParts, currentUserId, ct);
        var views = new List<ProfilePostViewDto>(items.Count);
        foreach (var d in items)
        {
            views.Add(new ProfilePostViewDto(
                d.Id, d.Type, d.Status, d.Title, d.Description, d.Skills, d.CreatedAt, d.HasApplied,
                d.MyApplicationId, d.MyApplicationStatus, d.Semester, d.User, d.Major,
                await GetAuthorGroupAsync(d.User?.UserId, d.SemesterId, ct)));
        }
        return views;
    }

    private async Task<PostUserGroupDto?> GetAuthorGroupAsync(Guid? authorId, Guid semesterId, CancellationToken ct)
    {
        if (authorId is not Guid userId)
            return null;

        var check = await groupQueries.CheckUserGroupAsync(userId, semesterId, includePending: false, ct);
        if (!check.HasGroup || check.GroupId is not Guid groupId)
            return null;

        var members = await groupQueries.ListActiveMembersAsync(groupId, ct);
        return new PostUserGroupDto(groupId, members.Select(m => m.UserId).ToArray());
    }

    public async Task UpdateAsync(Guid profilePostId, Guid currentUserId, UpdateProfilePostRequest req, CancellationToken ct)
    {
        var owner = await queries.GetPostOwnerAsync(profilePostId, ct);
        if (owner == default)
            throw new NotFoundException("Không tìm thấy bài hồ sơ.");
        if (owner.OwnerUserId is null || owner.OwnerUserId.Value != currentUserId)
            throw new ForbiddenException("Đây không phải bài hồ sơ của bạn.");

        string? status = null;
        if (!string.IsNullOrWhiteSpace(req.Status))
        {
            var normalized = req.Status.Trim().ToLowerInvariant();
            if (normalized is not ("open" or "closed" or "expired"))
                throw new ConflictException("Trạng thái không hợp lệ.");
            status = normalized;
        }

        await repo.UpdatePostAsync(
            profilePostId,
            req.Title,
            req.Description,
            req.Skills,
            status,
            requiredSkillsJson: null,
            applicationDeadline: null,
            ct);
    }

    public async Task DeleteAsync(Guid profilePostId, Guid currentUserId, CancellationToken ct)
    {
        var owner = await queries.GetPostOwnerAsync(profilePostId, ct);
        if (owner == default)
            throw new NotFoundException("Không tìm thấy bài hồ sơ.");
        if (owner.OwnerUserId is null || owner.OwnerUserId.Value != currentUserId)
            throw new ForbiddenException("Đây không phải bài hồ sơ của bạn.");
        await repo.DeletePostAsync(profilePostId, ct);
    }

   public async Task InviteAsync(Guid profilePostId, Guid currentUserId, CancellationToken ct)
    {
        var owner = await queries.GetPostOwnerAsync(profilePostId, ct);
        if (owner.OwnerUserId is null)
            throw new ConflictException("Đây không phải bài hồ sơ.");

        if (!string.Equals(owner.Status, "open", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Bài hồ sơ không còn mở.");

        if (owner.ApplicationDeadline.HasValue && owner.ApplicationDeadline.Value <= DateTime.UtcNow)
        {
            await repo.UpdatePostAsync(profilePostId, null, null, null, "expired", null, null, ct);
            throw new ConflictException("Bài hồ sơ đã hết hạn.");
        }

        var groupId = await groupQueries.GetLeaderGroupIdAsync(currentUserId, owner.SemesterId, ct)
            ?? throw new ForbiddenException("Bạn không là trưởng nhóm nào trong học kỳ này.");

        var groupDetail = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        var (maxMembers, activeCount) = await groupQueries.GetGroupCapacityAsync(groupId, ct);
        if (activeCount >= maxMembers)
            throw new ConflictException("Nhóm đã đủ thành viên.");

        var hasActive = await groupQueries.HasActiveMembershipInSemesterAsync(
            owner.OwnerUserId.Value,
            owner.SemesterId,
            ct);

        if (hasActive)
            throw new ConflictException("Người dùng đã tham gia hoặc đang chờ vào một nhóm trong học kỳ này.");

        var ownerDetail = await userQueries.GetAdminDetailAsync(owner.OwnerUserId.Value, ct)
            ?? throw new ConflictException("Không tìm thấy hồ sơ người dùng.");
        var studentMajorId = ownerDetail.MajorId;
        if (groupDetail.MajorId.HasValue)
        {
            if (!studentMajorId.HasValue || studentMajorId.Value != groupDetail.MajorId.Value)
                throw new ConflictException("Chuyên ngành của sinh viên không khớp với chuyên ngành của nhóm.");
        }

        var existing = await queries.FindApplicationByPostAndGroupAsync(profilePostId, groupId, ct);
        if (existing.HasValue)
        {
            var (applicationId, status) = existing.Value;
            if (string.Equals(status, "pending", StringComparison.OrdinalIgnoreCase))
                throw new ConflictException($"Nhóm đã gửi lời mời cho bài đăng này.");

            await repo.ReactivateApplicationAsync(applicationId, null, ct);
            await BroadcastProfileInvitationAsync(owner.OwnerUserId.Value, groupId, groupDetail.Name, currentUserId, applicationId, ct);
            return;
        }
        var candidateId = await repo.CreateApplicationAsync(
            profilePostId,
            applicantUserId: null,
            applicantGroupId: groupId,
            appliedByUserId: currentUserId,
            message: null,
            ct);
        await BroadcastProfileInvitationAsync(owner.OwnerUserId.Value, groupId, groupDetail.Name, currentUserId, candidateId, ct);
    }

    public Task<IReadOnlyList<ProfilePostInvitationDto>> ListInvitationsAsync(Guid currentUserId, string? status, CancellationToken ct)
        => queries.ListProfileInvitationsAsync(currentUserId, status, ct);

    public async Task AcceptInvitationAsync(Guid postId, Guid candidateId, Guid currentUserId, CancellationToken ct)
    {
        var invitation = await queries.GetProfileInvitationAsync(candidateId, currentUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy lời mời.");
        if (invitation.PostId != postId)
            throw new ForbiddenException("Lời mời không thuộc bài đăng này.");
        if (!string.Equals(invitation.Status, "pending", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Lời mời đã được xử lý.");

        var (maxMembers, activeCount) = await groupQueries.GetGroupCapacityAsync(invitation.GroupId, ct);
        if (activeCount >= maxMembers)
            throw new ConflictException("Nhóm đã đủ thành viên.");

        var hasActive = await groupQueries.HasActiveMembershipInSemesterAsync(currentUserId, invitation.SemesterId, ct);
        if (hasActive)
            throw new ConflictException("Người dùng đã tham gia hoặc đang chờ vào một nhóm trong học kỳ này.");

        var userDetail = await userQueries.GetAdminDetailAsync(currentUserId, ct)
            ?? throw new ConflictException("Không tìm thấy hồ sơ người dùng.");
        var userMajor = userDetail.MajorId;
        if (invitation.GroupMajorId.HasValue)
        {
            if (!userMajor.HasValue || userMajor.Value != invitation.GroupMajorId.Value)
                throw new ConflictException("Chuyên ngành của sinh viên không khớp với chuyên ngành của nhóm.");
        }
        var revoked = await unitOfWork.ExecuteAsync(async () =>
        {
            await groupRepo.AddMembershipAsync(invitation.GroupId, currentUserId, invitation.SemesterId, "member", ct);
            await repo.UpdateApplicationStatusAsync(candidateId, "accepted", ct);
            await repo.RejectPendingProfileInvitationsAsync(currentUserId, invitation.SemesterId, candidateId, ct);
            await repo.DeleteProfilePostsForUserAsync(currentUserId, invitation.SemesterId, ct);
            await repo.WithdrawPendingApplicationsForUserInSemesterAsync(currentUserId, invitation.SemesterId, ct);
            return await invitationRepo.RevokePendingForUserInSemesterAsync(currentUserId, invitation.SemesterId, null, ct);
        }, ct);
        foreach (var (revokedId, revokedGroupId) in revoked)
        {
            await invitationNotifier.NotifyInvitationStatusAsync(currentUserId, revokedId, "revoked", ct);
            await invitationNotifier.NotifyGroupPendingAsync(revokedGroupId, ct);
        }
        await invitationNotifier.NotifyInvitationStatusAsync(currentUserId, candidateId, "accepted", ct);
        await invitationNotifier.NotifyGroupPendingAsync(invitation.GroupId, ct);
    }

    public async Task RejectInvitationAsync(Guid postId, Guid candidateId, Guid currentUserId, CancellationToken ct)
    {
        var invitation = await queries.GetProfileInvitationAsync(candidateId, currentUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy lời mời.");
        if (invitation.PostId != postId)
            throw new ForbiddenException("Lời mời không thuộc bài đăng này.");
        if (!string.Equals(invitation.Status, "pending", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Lời mời đã được xử lý.");

        await repo.UpdateApplicationStatusAsync(candidateId, "rejected", ct);
        await invitationNotifier.NotifyInvitationStatusAsync(currentUserId, candidateId, "rejected", ct);
        await invitationNotifier.NotifyGroupPendingAsync(invitation.GroupId, ct);
    }

    private async Task BroadcastProfileInvitationAsync(Guid inviteeUserId, Guid groupId, string groupName, Guid leaderUserId, Guid candidateId, CancellationToken ct)
    {
        var dto = new InvitationRealtimeDto(
            candidateId,
            groupId,
            groupName,
            "profile_post",
            "pending",
            DateTime.UtcNow,
            leaderUserId,
            null,
            null);

        await invitationNotifier.NotifyInvitationCreatedAsync(inviteeUserId, dto, ct);
        await invitationNotifier.NotifyGroupPendingAsync(groupId, ct);
    }

}
