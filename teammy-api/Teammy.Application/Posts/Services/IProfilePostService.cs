using Teammy.Application.Posts.Dtos;

namespace Teammy.Application.Posts.Services;

public interface IProfilePostService
{
    Task<Guid> CreateAsync(Guid currentUserId, CreateProfilePostRequest req, CancellationToken ct);
    Task<ProfilePostViewDto> GetAsync(Guid id, Guid? currentUserId, CancellationToken ct);
    Task<IReadOnlyList<ProfilePostViewDto>> ListAsync(string? skills, Guid? majorId, string? status, Guid? currentUserId, CancellationToken ct);
    Task UpdateAsync(Guid profilePostId, Guid currentUserId, UpdateProfilePostRequest req, CancellationToken ct);
    Task DeleteAsync(Guid profilePostId, Guid currentUserId, CancellationToken ct);
    Task InviteAsync(Guid profilePostId, Guid currentUserId, CancellationToken ct);
    Task<IReadOnlyList<ProfilePostInvitationDto>> ListInvitationsAsync(Guid currentUserId, string? status, CancellationToken ct);
    Task AcceptInvitationAsync(Guid postId, Guid candidateId, Guid currentUserId, CancellationToken ct);
    Task RejectInvitationAsync(Guid postId, Guid candidateId, Guid currentUserId, CancellationToken ct);
}
