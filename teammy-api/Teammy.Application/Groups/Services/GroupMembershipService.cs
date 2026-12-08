using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Moderation;

namespace Teammy.Application.Groups.Services;

public sealed class GroupMembershipService(
    IGroupRepository repository,
    IGroupReadOnlyQueries groups,
    IUserReadOnlyQueries users,
    IStudentSemesterReadOnlyQueries semesters,
    ISemesterReadOnlyQueries policies,
    IForumModerationRepository moderation,
    IActivityLogService activityLog,
    ILogger<GroupMembershipService> logger) : IGroupMembershipService
{
    public async Task EnsureEligibleAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var group = await GetGroupAsync(groupId, ct);
        await EnsureEligibleAsync(group, userId, ct, moderatorOverride: false);
    }

    public async Task AddMemberAsync(Guid groupId, Guid userId, Func<Task> acceptRequest, CancellationToken ct, bool moderatorOverride = false)
    {
        // Khóa sinh viên trước để hai luồng vào hai nhóm không tranh chấp khi dọn các yêu cầu còn chờ.
        if (!await repository.LockMembershipUserAsync(userId, ct))
            throw new NotFoundException("Không tìm thấy người dùng.");

        await repository.LockGroupStatusAsync(groupId, ct);
        var group = await GetGroupAsync(groupId, ct);
        await EnsureEligibleAsync(group, userId, ct, moderatorOverride);

        var (maxMembers, activeCount) = await groups.GetGroupCapacityAsync(groupId, ct);
        if (activeCount >= maxMembers)
            throw new ConflictException("Nhóm đã đủ thành viên.");

        await acceptRequest();
        await repository.AddMembershipAsync(groupId, userId, group.SemesterId, "member", ct);
    }

    public async Task NotifyJoinedAsync(Guid userId, Guid groupId, string message, CancellationToken ct, Guid? invitationId = null)
    {
        try
        {
            await activityLog.LogAsync(new ActivityLogCreateRequest(userId, "group", "GROUP_MEMBER_JOINED")
            {
                GroupId = groupId,
                EntityId = groupId,
                TargetUserId = userId,
                Message = message,
                Metadata = invitationId.HasValue ? new { invitationId } : null,
                NotifyGroup = true
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không ghi được nhật ký tham gia nhóm {GroupId}.", groupId);
        }
    }

    private async Task<GroupDetailDto> GetGroupAsync(Guid groupId, CancellationToken ct)
        => await groups.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");

    private async Task EnsureEligibleAsync(GroupDetailDto group, Guid userId, CancellationToken ct, bool moderatorOverride)
    {
        if (string.Equals(group.Status, "closed", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Nhóm đã đóng. Không thể thêm thành viên.");

        if (!moderatorOverride)
        {
            var policy = await policies.GetPolicyAsync(group.SemesterId, ct);
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            if (policy is null || today < policy.TeamSelfSelectStart || today > policy.TeamSelfSelectEnd)
                throw new ConflictException("Đã hết thời gian tự tham gia nhóm. Vui lòng liên hệ điều phối viên.");
        }

        var user = await users.GetAdminDetailAsync(userId, ct)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        if (!user.IsActive || !string.Equals(user.Role, "student", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Chỉ sinh viên có tài khoản đang hoạt động mới được tham gia nhóm.");
        if (await moderation.FindActiveLockAsync(userId, ct) is not null)
            throw new ConflictException("Tài khoản đang bị khóa không được tham gia nhóm.");
        if (await semesters.GetCurrentSemesterIdAsync(userId, ct) != group.SemesterId)
            throw new ConflictException("Sinh viên phải thuộc cùng học kỳ với nhóm.");
        if ((!user.MajorId.HasValue || (group.MajorId.HasValue && user.MajorId != group.MajorId))
            && group.SemesterId == await groups.GetActiveSemesterIdAsync(ct))
            throw new ConflictException("Chuyên ngành của sinh viên không khớp với chuyên ngành của nhóm.");
        if (await groups.HasActiveMembershipInSemesterAsync(userId, group.SemesterId, ct))
            throw new ConflictException("Người dùng đã tham gia hoặc đang chờ vào một nhóm trong học kỳ này.");
    }
}
