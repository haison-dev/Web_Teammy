namespace Teammy.Application.Groups.Services;

public interface IGroupMembershipService
{
    Task EnsureEligibleAsync(Guid groupId, Guid userId, CancellationToken ct);
    Task AddMemberAsync(Guid groupId, Guid userId, Func<Task> acceptRequest, CancellationToken ct);
    Task NotifyJoinedAsync(Guid userId, Guid groupId, string message, CancellationToken ct, Guid? invitationId = null);
}
