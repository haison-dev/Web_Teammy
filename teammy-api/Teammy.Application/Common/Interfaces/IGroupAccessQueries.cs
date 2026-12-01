namespace Teammy.Application.Common.Interfaces;

public interface IGroupAccessQueries
{
    Task<bool> IsMemberAsync(Guid groupId, Guid userId, CancellationToken ct);
    Task<bool> IsLeaderAsync(Guid groupId, Guid userId, CancellationToken ct);
    Task<bool> IsMentorAsync(Guid groupId, Guid userId, CancellationToken ct);
    Task<bool> AreAllMembersAsync(Guid groupId, IReadOnlyCollection<Guid> userIds, CancellationToken ct);
}
