namespace Teammy.Application.Groups.Services;

public interface IGroupTopicMentorService
{
    /// <summary>Gán, đổi hoặc nhả (topicId null) đề tài của nhóm. Đề tài cũ về open, đề tài mới chuyển closed.</summary>
    Task SetTopicAsync(Guid groupId, Guid actorId, Guid? topicId, string? reason, CancellationToken ct);
    Task SetMentorsAsync(Guid groupId, Guid actorId, IReadOnlyList<Guid>? mentorIds, string? reason, CancellationToken ct);
    Task HandleInvitationAsync(Guid groupId, Guid invitationId, Guid actorId, string? reason, bool remind, CancellationToken ct);
}
