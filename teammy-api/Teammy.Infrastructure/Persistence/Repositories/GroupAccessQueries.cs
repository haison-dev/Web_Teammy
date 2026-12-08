using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Domain.Authorization;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupAccessQueries(AppDbContext db) : IGroupAccessQueries
{
    public Task<Guid?> GetChatSessionIdAsync(Guid groupId, CancellationToken ct)
        => db.ChatSessions.AsNoTracking().Where(session => session.GroupId == groupId && session.Type == "group")
            .Select(session => (Guid?)session.ChatSessionId).FirstOrDefaultAsync(ct);

    public Task<bool> CanViewWorkspaceAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var monitors = Monitors();
        return db.Groups.AsNoTracking().AnyAsync(group => group.GroupId == groupId
            && (group.GroupMembers.Any(member => member.UserId == userId && (member.Status == "member" || member.Status == "leader"))
                || group.Mentors.Any(mentor => mentor.UserId == userId)
                || monitors.Any(user => user.UserId == userId)), ct);
    }

    public Task<bool> CanMonitorAllGroupsAsync(Guid userId, CancellationToken ct)
        => Monitors().AnyAsync(user => user.UserId == userId, ct);

    // Xem mọi nhóm theo quyền đã tích cho vai trò (M3.10), không theo tên vai trò.
    private IQueryable<Models.User> Monitors()
        => db.Users.AsNoTracking().Where(user => user.IsActive && user.UserRoles.Any(link => link.Role.RolePermissions
            .Any(permission => permission.PermissionKey == Permissions.Groups.Monitor || permission.PermissionKey == Permissions.Business.View)));

    public Task<bool> IsMemberAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking()
           .AnyAsync(m => m.GroupId == groupId && m.UserId == userId && (m.Status == "member" || m.Status == "leader"), ct);

    public Task<bool> IsLeaderAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking()
           .AnyAsync(m => m.GroupId == groupId && m.UserId == userId && m.Status == "leader", ct);

    public Task<bool> IsMentorAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.Groups.AsNoTracking()
            .AnyAsync(g => g.GroupId == groupId
                           && (g.Mentors.Any(mentor => mentor.UserId == userId)), ct);

    public async Task<IReadOnlyList<Guid>> ListParticipantUserIdsAsync(Guid groupId, CancellationToken ct)
    {
        var ids = await db.GroupMembers.AsNoTracking()
            .Where(m => m.GroupId == groupId && (m.Status == "member" || m.Status == "leader"))
            .Select(m => m.UserId)
            .ToListAsync(ct);

        ids.AddRange(await db.Set<Teammy.Infrastructure.Persistence.Models.GroupMentor>().AsNoTracking()
            .Where(m => m.GroupId == groupId).Select(m => m.UserId).ToListAsync(ct));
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
