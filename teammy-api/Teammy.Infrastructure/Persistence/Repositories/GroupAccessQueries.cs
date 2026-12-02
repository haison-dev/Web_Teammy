using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupAccessQueries(AppDbContext db) : IGroupAccessQueries
{
    public Task<bool> IsMemberAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking()
           .AnyAsync(m => m.GroupId == groupId && m.UserId == userId && (m.Status == "member" || m.Status == "leader"), ct);

    public Task<bool> IsLeaderAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking()
           .AnyAsync(m => m.GroupId == groupId && m.UserId == userId && m.Status == "leader", ct);

    public Task<bool> IsMentorAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.Groups.AsNoTracking()
            .AnyAsync(g => g.GroupId == groupId
                           && (g.MentorId == userId
                               || (g.MentorIds != null && g.MentorIds.Contains(userId))), ct);

    public async Task<bool> AreAllMembersAsync(Guid groupId, IReadOnlyCollection<Guid> userIds, CancellationToken ct)
    {
        var distinct = userIds.Distinct().ToArray();
        if (distinct.Length == 0) return true;

        var count = await db.GroupMembers.AsNoTracking()
            .CountAsync(m => m.GroupId == groupId && distinct.Contains(m.UserId)
                             && (m.Status == "member" || m.Status == "leader"), ct);
        return count == distinct.Length;
    }
}
