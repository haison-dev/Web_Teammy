using Microsoft.EntityFrameworkCore;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class AnnouncementReadOnlyQueries(AppDbContext db) : IAnnouncementReadOnlyQueries
{
    public async Task<IReadOnlyList<AnnouncementDto>> ListForUserAsync(Guid userId, AnnouncementFilter filter, CancellationToken ct)
    {
        var ctx = await BuildAccessContextAsync(userId, ct);
        var now = DateTime.UtcNow;
        var query = ApplyAccessFilter(ctx);

        if (!filter.IncludeExpired)
            query = query.Where(a => !a.ExpireAt.HasValue || a.ExpireAt >= now);
        if (filter.PinnedOnly)
            query = query.Where(a => a.Pinned);

        var queryWithAuthor =
            from a in query
            join u in db.Users.AsNoTracking() on a.CreatedBy equals u.UserId
            orderby a.Pinned descending, a.PublishAt descending
            select new AnnouncementDto(
                a.AnnouncementId,
                a.SemesterId,
                a.Scope,
                a.TargetRole,
                a.TargetGroupIds,
                a.TargetUserIds,
                a.Title,
                a.Content,
                a.Pinned,
                a.PublishAt,
                a.ExpireAt,
                a.CreatedBy,
                u.DisplayName ?? u.Email ?? string.Empty);

        var items = await queryWithAuthor.ToListAsync(ct);
        return items.Select(a => SanitizeForUser(a, ctx)).ToList();
    }

    public async Task<AnnouncementDto?> GetForUserAsync(Guid announcementId, Guid userId, CancellationToken ct)
    {
        var ctx = await BuildAccessContextAsync(userId, ct);

        var query =
            from a in ApplyAccessFilter(ctx)
            where a.AnnouncementId == announcementId
            join u in db.Users.AsNoTracking() on a.CreatedBy equals u.UserId
            select new AnnouncementDto(
                a.AnnouncementId,
                a.SemesterId,
                a.Scope,
                a.TargetRole,
                a.TargetGroupIds,
                a.TargetUserIds,
                a.Title,
                a.Content,
                a.Pinned,
                a.PublishAt,
                a.ExpireAt,
                a.CreatedBy,
                u.DisplayName ?? u.Email ?? string.Empty);

        var item = await query.FirstOrDefaultAsync(ct);
        return item is null ? null : SanitizeForUser(item, ctx);
    }

    private IQueryable<Announcement> ApplyAccessFilter(AnnouncementAccessContext ctx)
    {
        var roles = ctx.Roles.Select(r => r.ToLowerInvariant()).ToList();
        var groupIds = ctx.GroupIds.ToList();
        var groupIdsArr = groupIds.ToArray();
        var semesterIds = ctx.SemesterIds.ToList();

        return db.Announcements.AsNoTracking().Where(a =>
            a.Scope == AnnouncementScopes.Global
            || (a.Scope == AnnouncementScopes.Role && a.TargetRole != null && roles.Contains(a.TargetRole.ToLower()))
            || (a.Scope == AnnouncementScopes.Group && a.TargetGroupIds != null && groupIdsArr.Length > 0
                && a.TargetGroupIds.Any(gid => groupIdsArr.Contains(gid)))
            || (a.Scope == AnnouncementScopes.GroupsUnderstaffed && a.TargetGroupIds != null && groupIdsArr.Length > 0
                && a.TargetGroupIds.Any(gid => groupIdsArr.Contains(gid)))
            || (a.Scope == AnnouncementScopes.GroupsWithoutTopic && a.TargetGroupIds != null && groupIdsArr.Length > 0
                && a.TargetGroupIds.Any(gid => groupIdsArr.Contains(gid)))
            || ((a.Scope == AnnouncementScopes.Students || a.Scope == AnnouncementScopes.StudentsWithoutGroup)
                && a.TargetUserIds != null
                && a.TargetUserIds.Any(uid => uid == ctx.UserId))
            || (a.Scope == AnnouncementScopes.Semester && a.SemesterId.HasValue && semesterIds.Contains(a.SemesterId.Value))
        );
    }

    private async Task<AnnouncementAccessContext> BuildAccessContextAsync(Guid userId, CancellationToken ct)
    {
        var roles = await (
                from ur in db.UserRoles
                join r in db.Roles on ur.RoleId equals r.RoleId
                where ur.UserId == userId
                select r.Name.ToLower())
            .ToListAsync(ct);

        var members = await db.GroupMembers
            .Where(gm => gm.UserId == userId && (gm.Status == "leader" || gm.Status == "member"))
            .Select(gm => new { gm.GroupId, gm.SemesterId })
            .ToListAsync(ct);

        var mentorGroups = await db.Groups
            .Where(g => g.Mentors.Any(mentor => mentor.UserId == userId))
            .Select(g => new { g.GroupId, g.SemesterId })
            .ToListAsync(ct);

        var groupSet = members.Select(m => m.GroupId).Concat(mentorGroups.Select(m => m.GroupId)).ToHashSet();
        var semesterSet = members.Select(m => m.SemesterId).Concat(mentorGroups.Select(m => m.SemesterId)).ToHashSet();
        var roleSet = roles.ToHashSet(StringComparer.OrdinalIgnoreCase);

        return new AnnouncementAccessContext(roleSet, groupSet, semesterSet, userId);
    }

    private sealed record AnnouncementAccessContext(
        HashSet<string> Roles,
        HashSet<Guid> GroupIds,
        HashSet<Guid> SemesterIds,
        Guid UserId
    );

    private static AnnouncementDto SanitizeForUser(AnnouncementDto dto, AnnouncementAccessContext ctx)
    {
        IReadOnlyList<Guid>? groupTargets = null;
        if (dto.TargetGroupIds is not null && ctx.GroupIds.Count > 0)
        {
            var filtered = dto.TargetGroupIds.Where(ctx.GroupIds.Contains).ToArray();
            groupTargets = filtered.Length == 0 ? null : filtered;
        }

        IReadOnlyList<Guid>? userTargets = null;
        if (dto.TargetUserIds is not null && dto.TargetUserIds.Contains(ctx.UserId))
            userTargets = new[] { ctx.UserId };

        return dto with
        {
            TargetGroupIds = groupTargets,
            TargetUserIds = userTargets
        };
    }
}
