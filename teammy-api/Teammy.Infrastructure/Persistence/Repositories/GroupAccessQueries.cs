using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupAccessQueries(AppDbContext db) : IGroupAccessQueries
{
    public Task<bool> CanViewWorkspaceAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var moderators = Moderators();
        return db.Groups.AsNoTracking().AnyAsync(group => group.GroupId == groupId
            && (group.GroupMembers.Any(member => member.UserId == userId && (member.Status == "member" || member.Status == "leader"))
                || group.MentorId == userId || (group.MentorIds != null && group.MentorIds.Contains(userId))
                || moderators.Any(user => user.UserId == userId)), ct);
    }

    public Task<bool> IsModeratorAsync(Guid userId, CancellationToken ct)
        => Moderators().AnyAsync(user => user.UserId == userId, ct);

    private IQueryable<Models.User> Moderators()
        => db.Users.AsNoTracking().Where(user => user.IsActive && user.UserRoles.Any(link => link.Role.Name == "moderator"));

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

    public async Task<IReadOnlyList<Guid>> ListParticipantUserIdsAsync(Guid groupId, CancellationToken ct)
    {
        var ids = await db.GroupMembers.AsNoTracking()
            .Where(m => m.GroupId == groupId && (m.Status == "member" || m.Status == "leader"))
            .Select(m => m.UserId)
            .ToListAsync(ct);

        var group = await db.Groups.AsNoTracking()
            .Where(g => g.GroupId == groupId)
            .Select(g => new { g.MentorId, g.MentorIds })
            .FirstOrDefaultAsync(ct);
        if (group?.MentorId is Guid mentorId) ids.Add(mentorId);
        if (group?.MentorIds is { } mentorIds) ids.AddRange(mentorIds);

        return ids.Distinct().ToList();
    }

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
