using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupAccessQueries(AppDbContext db) : IGroupAccessQueries
{
    public Task<bool> IsMemberAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.group_members.AsNoTracking()
           .AnyAsync(m => m.group_id == groupId && m.user_id == userId && (m.status == "member" || m.status == "leader"), ct);

    public Task<bool> IsLeaderAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.group_members.AsNoTracking()
           .AnyAsync(m => m.group_id == groupId && m.user_id == userId && m.status == "leader", ct);

    public Task<bool> IsMentorAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.groups.AsNoTracking()
            .AnyAsync(g => g.group_id == groupId
                           && (g.mentor_id == userId
                               || (g.mentor_ids != null && g.mentor_ids.Contains(userId))), ct);

    public async Task<bool> AreAllMembersAsync(Guid groupId, IReadOnlyCollection<Guid> userIds, CancellationToken ct)
    {
        var distinct = userIds.Distinct().ToArray();
        if (distinct.Length == 0) return true;

        var count = await db.group_members.AsNoTracking()
            .CountAsync(m => m.group_id == groupId && distinct.Contains(m.user_id)
                             && (m.status == "member" || m.status == "leader"), ct);
        return count == distinct.Length;
    }
}
