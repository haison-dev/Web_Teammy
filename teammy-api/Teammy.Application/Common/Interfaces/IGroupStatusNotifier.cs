namespace Teammy.Application.Common.Interfaces;

public interface IGroupStatusNotifier
{
    Task RevokeGroupAccessAsync(Guid groupId, IEnumerable<Guid> userIds, CancellationToken ct);
    Task NotifyGroupStatusAsync(Guid groupId, Guid userId, string status, string action, CancellationToken ct);
}
