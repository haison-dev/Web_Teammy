using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Groups.Services;

public interface IGroupPendingService
{
    Task<IReadOnlyList<GroupPendingItemDto>> ListAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task AcceptAsync(Guid pendingId, string? type, Guid? postId, Guid currentUserId, CancellationToken ct);
    Task RejectAsync(Guid pendingId, string? type, Guid? postId, Guid currentUserId, CancellationToken ct);
}
