using Teammy.Application.Invitations.Dtos;

namespace Teammy.Application.Invitations.Services;

public interface IInvitationService
{
    Task<Guid> InviteUserAsync(Guid groupId, Guid inviteeUserId, Guid invitedByUserId, string? message, CancellationToken ct);
    Task<IReadOnlyList<Guid>> InviteMentorAsync(Guid groupId, Guid topicId, Guid mentorUserId, Guid invitedByUserId, string? message, CancellationToken ct);
    Task<Guid> RequestMentorAsync(Guid groupId, Guid topicId, Guid mentorUserId, string? message, CancellationToken ct);
    Task AcceptAsync(Guid invitationId, Guid currentUserId, CancellationToken ct);
    Task DeclineAsync(Guid invitationId, Guid currentUserId, CancellationToken ct);
    Task CancelAsync(Guid invitationId, Guid currentUserId, CancellationToken ct);
    Task<IReadOnlyList<InvitationListItemDto>> ListMyInvitationsAsync(Guid currentUserId, string? status, Guid? semesterId, Guid? majorId, CancellationToken ct);
    Task ApproveMentorInvitationAsync(Guid invitationId, Guid leaderUserId, CancellationToken ct);
    Task RejectMentorInvitationAsync(Guid invitationId, Guid leaderUserId, CancellationToken ct);
}
