using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;

namespace Teammy.Application.Groups.Services;

public sealed class GroupTopicMentorService(
    IGroupRepository groupRepository,
    IGroupReadOnlyQueries groups,
    IGroupInterventionRepository writer,
    IMentorQueries mentors,
    ISemesterReadOnlyQueries semesters,
    IInvitationReadOnlyQueries invitationQueries,
    IInvitationRepository invitations,
    IInvitationNotifier notifier,
    IGroupStatusNotifier groupStatus,
    IActivityLogService activity,
    IUnitOfWork unitOfWork) : IGroupTopicMentorService
{
    public async Task SetTopicAsync(Guid groupId, Guid actorId, Guid? topicId, string? reason, CancellationToken ct)
    {
        var explanation = RequireReason(reason);
        var (oldTopicId, revoked) = await unitOfWork.ExecuteAsync(async () =>
        {
            await LockGroupAsync(groupId, ct);
            var old = await writer.SetTopicAsync(groupId, topicId, ct);
            var affected = await writer.RevokeMentorInvitationsAsync(groupId, topicId, ct);
            return (old, affected);
        }, ct);

        var message = topicId.HasValue ? "Điều phối viên gán đề tài cho nhóm." : "Điều phối viên nhả đề tài của nhóm.";
        await LogAsync(groupId, actorId, topicId.HasValue ? "GROUP_TOPIC_ASSIGNED" : "GROUP_TOPIC_RELEASED",
            message, new { reason = explanation, oldTopicId, topicId }, ct);
        foreach (var invitation in revoked)
            await notifier.NotifyInvitationStatusAsync(invitation.InviteeUserId, invitation.InvitationId, "revoked", ct);
        foreach (var affectedGroupId in revoked.Select(i => i.GroupId).Distinct())
            await notifier.NotifyGroupPendingAsync(affectedGroupId, ct);
    }

    public async Task SetMentorsAsync(Guid groupId, Guid actorId, IReadOnlyList<Guid>? mentorIds, string? reason, CancellationToken ct)
    {
        var explanation = RequireReason(reason);
        if (mentorIds is null || mentorIds.Count == 0 || mentorIds.Contains(Guid.Empty) || mentorIds.Distinct().Count() != mentorIds.Count)
            throw new BadRequestException("Danh sách mentor phải có ít nhất một mentor và không được trùng.");

        var previous = await unitOfWork.ExecuteAsync(async () =>
        {
            await LockGroupAsync(groupId, ct);
            var group = await groups.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
            var current = (await groups.GetMentorsAsync(groupId, ct)).Select(mentor => mentor.UserId).ToArray();
            var policy = await semesters.GetPolicyAsync(group.SemesterId, ct);
            var limit = policy?.MaxGroupsPerMentor ?? MentorPolicy.DefaultMaxGroupsPerSemester;
            foreach (var id in mentorIds.Order())
            {
                if (!await groupRepository.LockMembershipUserAsync(id, ct) || !await mentors.IsActiveMentorAsync(id, ct))
                    throw new ConflictException("Tài khoản được chọn không phải mentor đang hoạt động.");
                if (!current.Contains(id) && await mentors.CountGroupsInSemesterAsync(id, group.SemesterId, groupId, ct) >= limit)
                    throw new ConflictException($"Mentor đã hướng dẫn đủ {limit} nhóm trong học kỳ này.");
            }
            await writer.SetMentorsAsync(groupId, mentorIds, ct);
            return current;
        }, ct);

        await groupStatus.RevokeGroupAccessAsync(groupId, previous.Except(mentorIds), ct);
        await LogAsync(groupId, actorId, "GROUP_MENTORS_CHANGED", "Điều phối viên cập nhật mentor của nhóm.",
            new { reason = explanation, previousMentorIds = previous, mentorIds }, ct);
    }

    public async Task HandleInvitationAsync(Guid groupId, Guid invitationId, Guid actorId, string? reason, bool remind, CancellationToken ct)
    {
        var explanation = RequireReason(reason);
        var invitee = await unitOfWork.ExecuteAsync(async () =>
        {
            await LockGroupAsync(groupId, ct);
            var invitation = await invitationQueries.GetAsync(invitationId, ct);
            if (invitation is null || invitation.GroupId != groupId || !invitation.TopicId.HasValue)
                throw new NotFoundException("Không tìm thấy lời mời mentor của nhóm.");
            if (invitation.Status != "pending" || invitation.ExpiresAt <= DateTime.UtcNow
                || (remind && invitation.RespondedAt.HasValue))
                throw new ConflictException("Lời mời mentor không còn chờ phản hồi.");
            if (!remind)
                await invitations.UpdateStatusAsync(invitationId, "revoked", DateTime.UtcNow, ct);
            return invitation.InviteeUserId;
        }, ct);

        var action = remind ? "GROUP_MENTOR_INVITATION_REMINDER" : "GROUP_MENTOR_INVITATION_REVOKED";
        var message = remind ? "Điều phối viên nhắc bạn phản hồi lời mời hướng dẫn nhóm." : "Điều phối viên thu hồi lời mời mentor.";
        await LogAsync(groupId, actorId, action, message, new { reason = explanation, invitationId }, ct, invitee);
        if (!remind)
        {
            await notifier.NotifyInvitationStatusAsync(invitee, invitationId, "revoked", ct);
            await notifier.NotifyGroupPendingAsync(groupId, ct);
        }
    }

    private async Task LockGroupAsync(Guid groupId, CancellationToken ct)
    {
        var status = await groupRepository.LockGroupStatusAsync(groupId, ct);
        if (status is null)
            throw new NotFoundException("Không tìm thấy nhóm.");
        if (status is "closed" or "pending_close")
            throw new ConflictException("Nhóm đã đóng hoặc đang chờ đóng.");
    }

    private Task LogAsync(Guid groupId, Guid actorId, string action, string message, object metadata, CancellationToken ct, Guid? target = null)
        => activity.LogAsync(new ActivityLogCreateRequest(actorId, "group", action)
        {
            GroupId = groupId,
            EntityId = groupId,
            TargetUserId = target,
            Message = message,
            Metadata = metadata,
            NotifyGroup = target is null,
            NotifyUserIds = target is Guid userId ? [userId] : null
        }, ct);

    private static string RequireReason(string? reason)
        => string.IsNullOrWhiteSpace(reason) ? throw new BadRequestException("Vui lòng nhập lý do can thiệp.") : reason.Trim();
}
