using Microsoft.EntityFrameworkCore;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Dtos;
using Teammy.Application.Common.Interfaces;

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
        CancellationToken ct)
    {
        var query = BuildScopeQuery(scope, semesterId, targetRole, targetGroupId, targetGroupIds, targetUserIds);
        if (query is null)
            return Array.Empty<AnnouncementRecipient>();

        return await query.ToListAsync(ct);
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
        CancellationToken ct)
    {
        var query = BuildScopeQuery(scope, semesterId, targetRole, targetGroupId, targetGroupIds, targetUserIds);
        if (query is null)
            return new PaginatedResult<AnnouncementRecipient>(0, page, pageSize, Array.Empty<AnnouncementRecipient>());

        var total = await query.CountAsync(ct);
        if (total == 0)
            return new PaginatedResult<AnnouncementRecipient>(0, page, pageSize, Array.Empty<AnnouncementRecipient>());

        var skip = (page - 1) * pageSize;
        var items = await query
            .OrderBy(r => r.DisplayName ?? r.Email)
            .ThenBy(r => r.Email)
            .Skip(skip)
            .Take(pageSize)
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

    private IQueryable<AnnouncementRecipient>? BuildScopeQuery(
        string scope,
        Guid? semesterId,
        string? targetRole,
        Guid? targetGroupId,
        IReadOnlyList<Guid>? targetGroupIds,
        IReadOnlyList<Guid>? targetUserIds)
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
            var s when s == AnnouncementScopes.Global => ProjectRecipients(QueryAllActiveUsers()),
            var s when s == AnnouncementScopes.Semester && semesterId.HasValue => ProjectRecipients(QuerySemesterUsers(semesterId.Value)),
            var s when s == AnnouncementScopes.Role && !string.IsNullOrWhiteSpace(normalizedRole) => ProjectRecipients(QueryRoleUsers(normalizedRole!)),
            var s when s == AnnouncementScopes.Group && targetGroupId.HasValue => ProjectRecipients(QueryGroupUsers(targetGroupId.Value)),
            var s when s == AnnouncementScopes.Group && groupFilter is { Count: > 0 } => ProjectRecipients(QueryGroupUsers(groupFilter)),
            var s when s == AnnouncementScopes.GroupsWithoutTopic && semesterId.HasValue => ProjectRecipients(QueryGroupsWithoutTopic(semesterId.Value, groupFilter)),
            var s when s == AnnouncementScopes.GroupsUnderstaffed && semesterId.HasValue => ProjectRecipients(QueryUnderstaffedGroups(semesterId.Value, groupFilter)),
            var s when s == AnnouncementScopes.StudentsWithoutGroup && semesterId.HasValue => ProjectRecipients(QueryStudentsWithoutGroup(semesterId.Value, userFilter)),
            _ => null
        };
    }

    private static IQueryable<AnnouncementRecipient> ProjectRecipients(IQueryable<RecipientProjection> source)
        => source
            .Select(x => new { x.UserId, x.Email, x.DisplayName })
            .Distinct()
            .Select(x => new AnnouncementRecipient(
                x.UserId,
                x.Email!,
                x.DisplayName
            ));

    private IQueryable<RecipientProjection> QueryAllActiveUsers()
        => db.Users.AsNoTracking()
            .Where(u => u.IsActive && !string.IsNullOrWhiteSpace(u.Email))
            .Select(u => new RecipientProjection(u.UserId, u.Email!, u.DisplayName));

    private IQueryable<RecipientProjection> QuerySemesterUsers(Guid semesterId)
    {
        var members =
            from gm in db.GroupMembers.AsNoTracking()
            join u in db.Users.AsNoTracking() on gm.UserId equals u.UserId
            where gm.SemesterId == semesterId
                  && ActiveStatuses.Contains(gm.Status)
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
            select new RecipientProjection(u.UserId, u.Email!, u.DisplayName);

        var mentors =
            from g in db.Groups.AsNoTracking()
            from u in db.Users.AsNoTracking()
            where g.SemesterId == semesterId
                  && (g.MentorId == u.UserId
                      || (g.MentorIds != null && g.MentorIds.Contains(u.UserId)))
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
            select new RecipientProjection(u.UserId, u.Email!, u.DisplayName);

        return members.Union(mentors);
    }

    private IQueryable<RecipientProjection> QueryRoleUsers(string targetRole)
        => from ur in db.UserRoles.AsNoTracking()
           join r in db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
           join u in db.Users.AsNoTracking() on ur.UserId equals u.UserId
           where r.Name.ToLower() == targetRole
                 && u.IsActive
                 && !string.IsNullOrWhiteSpace(u.Email)
           select new RecipientProjection(u.UserId, u.Email!, u.DisplayName);

    private IQueryable<RecipientProjection> QueryGroupUsers(Guid groupId)
    {
        var members =
            from gm in db.GroupMembers.AsNoTracking()
            join u in db.Users.AsNoTracking() on gm.UserId equals u.UserId
            where gm.GroupId == groupId
                  && ActiveStatuses.Contains(gm.Status)
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
            select new RecipientProjection(u.UserId, u.Email!, u.DisplayName);

        var mentors =
            from g in db.Groups.AsNoTracking()
            from u in db.Users.AsNoTracking()
            where g.GroupId == groupId
                  && (g.MentorId == u.UserId
                      || (g.MentorIds != null && g.MentorIds.Contains(u.UserId)))
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
            select new RecipientProjection(u.UserId, u.Email!, u.DisplayName);

        return members.Union(mentors);
    }

    private IQueryable<RecipientProjection> QueryGroupUsers(IReadOnlySet<Guid> groupIds)
    {
        var members =
            from gm in db.GroupMembers.AsNoTracking()
            join u in db.Users.AsNoTracking() on gm.UserId equals u.UserId
            where groupIds.Contains(gm.GroupId)
                  && ActiveStatuses.Contains(gm.Status)
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
            select new RecipientProjection(u.UserId, u.Email!, u.DisplayName);

        var mentors =
            from g in db.Groups.AsNoTracking()
            from u in db.Users.AsNoTracking()
            where groupIds.Contains(g.GroupId)
                  && (g.MentorId == u.UserId
                      || (g.MentorIds != null && g.MentorIds.Contains(u.UserId)))
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
            select new RecipientProjection(u.UserId, u.Email!, u.DisplayName);

        return members.Union(mentors);
    }

    private IQueryable<RecipientProjection> QueryGroupsWithoutTopic(Guid semesterId, IReadOnlySet<Guid>? groupIds)
    {
        var query =
            from gm in db.GroupMembers.AsNoTracking()
            join g in db.Groups.AsNoTracking() on gm.GroupId equals g.GroupId
            join u in db.Users.AsNoTracking() on gm.UserId equals u.UserId
            where g.SemesterId == semesterId
                  && g.TopicId == null
                  && g.Status != null
                  && g.Status.ToLower() != "closed"
                  && gm.Status != null
                  && gm.Status.ToLower() == "leader"
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
            select new { g.GroupId, u.UserId, u.Email, u.DisplayName };

        if (groupIds is { Count: > 0 })
            query = query.Where(x => groupIds.Contains(x.GroupId));

        return query.Select(x => new RecipientProjection(x.UserId, x.Email!, x.DisplayName));
    }

    private IQueryable<RecipientProjection> QueryUnderstaffedGroups(Guid semesterId, IReadOnlySet<Guid>? groupIds)
    {
        var query =
            from gm in db.GroupMembers.AsNoTracking()
            join g in db.Groups.AsNoTracking() on gm.GroupId equals g.GroupId
            join u in db.Users.AsNoTracking() on gm.UserId equals u.UserId
            where g.SemesterId == semesterId
                  && g.Status != null
                  && g.Status.ToLower() != "closed"
                  && gm.Status != null
                  && gm.Status.ToLower() == "leader"
                  && u.IsActive
                  && !string.IsNullOrWhiteSpace(u.Email)
                  && db.GroupMembers.Count(x =>
                      x.GroupId == g.GroupId
                      && x.Status != null
                      && ActiveStatuses.Contains(x.Status.ToLower())) < g.MaxMembers
            select new { g.GroupId, u.UserId, u.Email, u.DisplayName };

        if (groupIds is { Count: > 0 })
            query = query.Where(x => groupIds.Contains(x.GroupId));

        return query.Select(x => new RecipientProjection(x.UserId, x.Email!, x.DisplayName));
    }

    private IQueryable<RecipientProjection> QueryStudentsWithoutGroup(Guid semesterId, IReadOnlySet<Guid>? userIds)
    {
        var query =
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
            select new { u.UserId, u.Email, u.DisplayName };

        if (userIds is { Count: > 0 })
            query = query.Where(x => userIds.Contains(x.UserId));

        return query.Select(x => new RecipientProjection(x.UserId, x.Email!, x.DisplayName));
    }

    private sealed record RecipientProjection(Guid UserId, string Email, string? DisplayName);
}
