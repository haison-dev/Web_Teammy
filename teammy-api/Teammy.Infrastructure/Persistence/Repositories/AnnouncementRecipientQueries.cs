using Microsoft.EntityFrameworkCore;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class AnnouncementRecipientQueries(AppDbContext db) : IAnnouncementRecipientQueries
{
    private static readonly string[] ActiveStatuses = { "leader", "member" };

    public async Task<IReadOnlyList<AnnouncementRecipient>> ResolveRecipientsAsync(
        string scope,
        Guid? semesterId,
        string? targetRole,
        Guid? targetGroupId,
        IReadOnlyList<Guid>? targetGroupIds,
        IReadOnlyList<Guid>? targetUserIds,
        CancellationToken ct,
        Guid? majorId = null)
    {
        var query = BuildScopeQuery(scope, semesterId, targetRole, targetGroupId, targetGroupIds, targetUserIds, majorId);
        if (query is null)
            return Array.Empty<AnnouncementRecipient>();

        return await ProjectRecipients(query).ToListAsync(ct);
    }

    public async Task<PaginatedResult<AnnouncementRecipient>> ListRecipientsAsync(
        string scope,
        Guid? semesterId,
        string? targetRole,
        Guid? targetGroupId,
        IReadOnlyList<Guid>? targetGroupIds,
        IReadOnlyList<Guid>? targetUserIds,
        int page,
        int pageSize,
        CancellationToken ct,
        Guid? majorId = null)
    {
        var query = BuildScopeQuery(scope, semesterId, targetRole, targetGroupId, targetGroupIds, targetUserIds, majorId);
        if (query is null)
            return new PaginatedResult<AnnouncementRecipient>(0, page, pageSize, Array.Empty<AnnouncementRecipient>());

        var total = await query.CountAsync(ct);
        if (total == 0)
            return new PaginatedResult<AnnouncementRecipient>(0, page, pageSize, Array.Empty<AnnouncementRecipient>());

        var skip = (page - 1) * pageSize;
        var items = await ProjectRecipients(query
                .OrderBy(user => user.DisplayName ?? user.Email)
                .ThenBy(user => user.Email)
                .ThenBy(user => user.UserId)
                .Skip(skip)
                .Take(pageSize))
            .ToListAsync(ct);

        return new PaginatedResult<AnnouncementRecipient>(total, page, pageSize, items);
    }

    public async Task<IReadOnlyList<Guid>> ResolveTargetGroupIdsAsync(
        string scope,
        Guid semesterId,
        IReadOnlyList<Guid>? targetGroupIds,
        CancellationToken ct)
    {
        if (targetGroupIds is { Count: > 0 })
            return targetGroupIds.Distinct().ToList();

        var normalizedScope = scope?.Trim().ToLowerInvariant() ?? string.Empty;
        if (normalizedScope == AnnouncementScopes.GroupsWithoutTopic)
        {
            return await db.Groups.AsNoTracking()
                .Where(g => g.SemesterId == semesterId
                            && g.TopicId == null
                            && g.Status != null
                            && g.Status.ToLower() != "closed")
                .Select(g => g.GroupId)
                .ToListAsync(ct);
        }

        if (normalizedScope == AnnouncementScopes.GroupsUnderstaffed)
        {
            return await db.Groups.AsNoTracking()
                .Where(g => g.SemesterId == semesterId
                            && g.Status != null
                            && g.Status.ToLower() != "closed"
                            && db.GroupMembers.Count(x =>
                                x.GroupId == g.GroupId
                                && x.Status != null
                                && ActiveStatuses.Contains(x.Status.ToLower())) < g.MaxMembers)
                .Select(g => g.GroupId)
                .ToListAsync(ct);
        }

        return Array.Empty<Guid>();
    }

    public async Task<IReadOnlyList<Guid>> ResolveTargetUserIdsAsync(
        string scope,
        Guid semesterId,
        IReadOnlyList<Guid>? targetUserIds,
        CancellationToken ct)
    {
        var normalizedScope = scope?.Trim().ToLowerInvariant() ?? string.Empty;
        if (normalizedScope != AnnouncementScopes.StudentsWithoutGroup)
            return Array.Empty<Guid>();

        if (targetUserIds is { Count: > 0 })
        {
            var filter = targetUserIds.Distinct().ToList();
            return await (
                    from ur in db.UserRoles.AsNoTracking()
                    join r in db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
                    join u in db.Users.AsNoTracking() on ur.UserId equals u.UserId
                    where filter.Contains(u.UserId)
                          && r.Name.ToLower() == "student"
                          && u.IsActive
                          && !string.IsNullOrWhiteSpace(u.Email)
                          && !db.GroupMembers.Any(gm => gm.UserId == u.UserId
                              && gm.SemesterId == semesterId
                              && gm.Status != null
                              && ActiveStatuses.Contains(gm.Status.ToLower()))
                    select u.UserId)
                .Distinct()
                .ToListAsync(ct);
        }

        return await (
                from ur in db.UserRoles.AsNoTracking()
                join r in db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
                join u in db.Users.AsNoTracking() on ur.UserId equals u.UserId
                where r.Name.ToLower() == "student"
                      && u.IsActive
                      && !string.IsNullOrWhiteSpace(u.Email)
                      && !db.GroupMembers.Any(gm => gm.UserId == u.UserId
                          && gm.SemesterId == semesterId
                          && gm.Status != null
                          && ActiveStatuses.Contains(gm.Status.ToLower()))
                select u.UserId)
            .Distinct()
            .ToListAsync(ct);
    }

    private IQueryable<User>? BuildScopeQuery(
        string scope,
        Guid? semesterId,
        string? targetRole,
        Guid? targetGroupId,
        IReadOnlyList<Guid>? targetGroupIds,
        IReadOnlyList<Guid>? targetUserIds,
        Guid? majorId)
    {
        var normalizedScope = scope?.Trim().ToLowerInvariant() ?? string.Empty;
        var normalizedRole = targetRole?.Trim().ToLowerInvariant();
        var groupFilter = targetGroupIds is { Count: > 0 }
            ? targetGroupIds.Distinct().ToHashSet()
            : null;
        var userFilter = targetUserIds is { Count: > 0 }
            ? targetUserIds.Distinct().ToHashSet()
            : null;

        return normalizedScope switch
        {
            var s when s == AnnouncementScopes.Global => QueryAllActiveUsers(),
            var s when s == AnnouncementScopes.Semester && semesterId.HasValue => QuerySemesterUsers(semesterId.Value),
            var s when s == AnnouncementScopes.Role && !string.IsNullOrWhiteSpace(normalizedRole) => QueryRoleUsers(normalizedRole!),
            var s when s == AnnouncementScopes.Group && targetGroupId.HasValue => QueryGroupUsers(new HashSet<Guid> { targetGroupId.Value }),
            var s when s == AnnouncementScopes.Group && groupFilter is { Count: > 0 } => QueryGroupUsers(groupFilter),
            var s when s == AnnouncementScopes.GroupsWithoutTopic && semesterId.HasValue => QueryGroupsWithoutTopic(semesterId.Value, groupFilter),
            var s when s == AnnouncementScopes.GroupsUnderstaffed && semesterId.HasValue => QueryUnderstaffedGroups(semesterId.Value, groupFilter),
            var s when s == AnnouncementScopes.Students && semesterId.HasValue => QueryEnrolledStudents(semesterId.Value, majorId, userFilter),
            var s when s == AnnouncementScopes.StudentsWithoutGroup && semesterId.HasValue => QueryStudentsWithoutGroup(semesterId.Value, userFilter),
            _ => null
        };
    }

    private static IQueryable<AnnouncementRecipient> ProjectRecipients(IQueryable<User> source)
        => source.Select(user => new AnnouncementRecipient(user.UserId, user.Email!, user.DisplayName));

    private IQueryable<User> QueryAllActiveUsers()
        => db.Users.AsNoTracking()
            .Where(u => u.IsActive && !string.IsNullOrWhiteSpace(u.Email));

    private IQueryable<User> QuerySemesterUsers(Guid semesterId)
    {
        var memberIds =
            from gm in db.GroupMembers.AsNoTracking()
            where gm.SemesterId == semesterId
                  && ActiveStatuses.Contains(gm.Status)
            select gm.UserId;

        var mentorIds = db.Groups.AsNoTracking()
            .Where(g => g.SemesterId == semesterId)
            .SelectMany(g => g.Mentors.Select(mentor => mentor.UserId));

        return QueryUsersByIds(memberIds.Union(mentorIds));
    }

    private IQueryable<User> QueryRoleUsers(string targetRole)
        => QueryUsersByIds(
            from ur in db.UserRoles.AsNoTracking()
            join r in db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
            where r.Name.ToLower() == targetRole
            select ur.UserId);

    private IQueryable<User> QueryGroupUsers(IReadOnlySet<Guid> groupIds)
    {
        var memberIds =
            from gm in db.GroupMembers.AsNoTracking()
            where groupIds.Contains(gm.GroupId)
                  && ActiveStatuses.Contains(gm.Status)
            select gm.UserId;

        var mentorIds = db.Groups.AsNoTracking()
            .Where(g => groupIds.Contains(g.GroupId))
            .SelectMany(g => g.Mentors.Select(mentor => mentor.UserId));

        return QueryUsersByIds(memberIds.Union(mentorIds));
    }

    private IQueryable<User> QueryUsersByIds(IQueryable<Guid> userIds)
        => QueryAllActiveUsers().Where(user => userIds.Contains(user.UserId));

    private IQueryable<User> QueryGroupsWithoutTopic(Guid semesterId, IReadOnlySet<Guid>? groupIds)
    {
        var query =
            from gm in db.GroupMembers.AsNoTracking()
            join g in db.Groups.AsNoTracking() on gm.GroupId equals g.GroupId
            where g.SemesterId == semesterId
                  && g.TopicId == null
                  && g.Status != null
                  && g.Status.ToLower() != "closed"
                  && gm.Status != null
                  && gm.Status.ToLower() == "leader"
            select new { g.GroupId, gm.UserId };

        if (groupIds is { Count: > 0 })
            query = query.Where(x => groupIds.Contains(x.GroupId));

        return QueryUsersByIds(query.Select(x => x.UserId));
    }

    private IQueryable<User> QueryUnderstaffedGroups(Guid semesterId, IReadOnlySet<Guid>? groupIds)
    {
        var query =
            from gm in db.GroupMembers.AsNoTracking()
            join g in db.Groups.AsNoTracking() on gm.GroupId equals g.GroupId
            where g.SemesterId == semesterId
                  && g.Status != null
                  && g.Status.ToLower() != "closed"
                  && gm.Status != null
                  && gm.Status.ToLower() == "leader"
                  && db.GroupMembers.Count(x =>
                      x.GroupId == g.GroupId
                      && x.Status != null
                      && ActiveStatuses.Contains(x.Status.ToLower())) < g.MaxMembers
            select new { g.GroupId, gm.UserId };

        if (groupIds is { Count: > 0 })
            query = query.Where(x => groupIds.Contains(x.GroupId));

        return QueryUsersByIds(query.Select(x => x.UserId));
    }

    private IQueryable<User> QueryEnrolledStudents(Guid semesterId, Guid? majorId, IReadOnlySet<Guid>? userIds)
    {
        var query = QueryAllActiveUsers().Where(user =>
            user.UserRoles.Any(role => role.Role.Name == "student") &&
            db.StudentSemesters.Any(link => link.SemesterId == semesterId && link.UserId == user.UserId));

        if (majorId.HasValue)
            query = query.Where(user => user.MajorId == majorId.Value);
        if (userIds is { Count: > 0 })
            query = query.Where(user => userIds.Contains(user.UserId));

        return query;
    }

    private IQueryable<User> QueryStudentsWithoutGroup(Guid semesterId, IReadOnlySet<Guid>? userIds)
    {
        var query =
            from ur in db.UserRoles.AsNoTracking()
            join r in db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
            where r.Name.ToLower() == "student"
                  && !db.GroupMembers.Any(gm => gm.UserId == ur.UserId
                      && gm.SemesterId == semesterId
                      && gm.Status != null
                      && ActiveStatuses.Contains(gm.Status.ToLower()))
            select ur.UserId;

        if (userIds is { Count: > 0 })
            query = query.Where(userId => userIds.Contains(userId));

        return QueryUsersByIds(query);
    }
}
