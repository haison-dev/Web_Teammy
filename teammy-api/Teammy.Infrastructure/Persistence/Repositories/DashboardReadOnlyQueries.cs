using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Dashboard.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class DashboardReadOnlyQueries(AppDbContext db) : IDashboardReadOnlyQueries
{
    public async Task<SystemDashboardDto> GetSystemStatsAsync(CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var cutoff = now.AddDays(-7);
        var total = await db.Users.CountAsync(ct);
        var disabled = await db.Users.CountAsync(user => !user.IsActive, ct);
        var locks = await db.Set<Models.UserSanction>().Where(item => item.Type == "lock" && item.RevokedAt == null
                && (item.EndsAt == null || item.EndsAt > now)).Select(item => item.UserId).Distinct().CountAsync(ct);
        var logins = await db.ActivityLogs.CountAsync(log => log.Action == "ACCOUNT_LOGIN" && log.CreatedAt >= cutoff, ct);
        return new SystemDashboardDto(total, total - disabled, disabled, locks, logins);
    }

    public async Task<DashboardStatsDto> GetStatsAsync(Guid? semesterId, CancellationToken ct)
    {
        var usersTotal = await db.Users.CountAsync(ct);
        var usersActive = await db.Users.CountAsync(u => u.IsActive, ct);

        var topicsQuery = db.Topics.AsNoTracking();
        var groupsQuery = db.Groups.AsNoTracking();
        var postsQuery = db.RecruitmentPosts.AsNoTracking();

        if (semesterId.HasValue)
        {
            topicsQuery = topicsQuery.Where(t => t.SemesterId == semesterId.Value);
            groupsQuery = groupsQuery.Where(g => g.SemesterId == semesterId.Value);
            postsQuery = postsQuery.Where(p => p.SemesterId == semesterId.Value);
        }

        var topicsTotal = await topicsQuery.CountAsync(ct);
        var topicsOpen = await topicsQuery.CountAsync(t => t.Status == "open", ct);
        var groupsTotal = await groupsQuery.CountAsync(ct);
        var groupsRecruiting = await groupsQuery.CountAsync(g => g.Status == "recruiting", ct);
        var groupsActive = await groupsQuery.CountAsync(g => g.Status == "active", ct);
        var postsTotal = await postsQuery.CountAsync(ct);
        var postsGroup = await postsQuery.CountAsync(p => p.PostType == "group_hiring", ct);
        var postsIndividual = await postsQuery.CountAsync(p => p.PostType == "individual", ct);

        return new DashboardStatsDto(
            usersTotal,
            usersActive,
            topicsTotal,
            topicsOpen,
            groupsTotal,
            groupsRecruiting,
            groupsActive,
            postsTotal,
            postsGroup,
            postsIndividual);
    }

    public async Task<ModeratorDashboardStatsDto> GetModeratorStatsAsync(Guid? semesterId, CancellationToken ct)
    {
        Guid? resolvedSemesterId = semesterId;
        string? semesterLabel = null;

        if (resolvedSemesterId.HasValue)
        {
            var info = await db.Semesters.AsNoTracking()
                .Where(s => s.SemesterId == resolvedSemesterId.Value)
                .Select(s => new { s.SemesterId, s.Season, s.Year })
                .FirstOrDefaultAsync(ct);

            if (info is null)
            {
                resolvedSemesterId = null;
            }
            else
            {
                semesterLabel = BuildSemesterLabel(info.Season, info.Year);
            }
        }

        if (!resolvedSemesterId.HasValue)
        {
            var active = await db.Semesters.AsNoTracking()
                .Where(s => s.IsActive)
                .OrderByDescending(s => s.StartDate ?? DateOnly.MinValue)
                .ThenByDescending(s => s.Year)
                .Select(s => new { s.SemesterId, s.Season, s.Year })
                .FirstOrDefaultAsync(ct);

            if (active is not null)
            {
                resolvedSemesterId = active.SemesterId;
                semesterLabel = BuildSemesterLabel(active.Season, active.Year);
            }
        }

        var groupsQuery = db.Groups
            .AsNoTracking()
            .Where(g => g.Status != "archived");
        if (resolvedSemesterId.HasValue)
            groupsQuery = groupsQuery.Where(g => g.SemesterId == resolvedSemesterId.Value);

        var totalGroups = await groupsQuery.CountAsync(ct);
        var groupsWithoutTopic = await groupsQuery.Where(g => g.TopicId == null).CountAsync(ct);

        // Các nhóm còn chỗ nhận thêm thành viên.
        var memberStatuses = new[] { "member", "leader", "pending" };
        var groupsWithoutMember = await groupsQuery
            .Where(g => db.GroupMembers
                .AsNoTracking()
                .Where(gm => gm.GroupId == g.GroupId && memberStatuses.Contains(gm.Status))
                .Count() < g.MaxMembers)
            .CountAsync(ct);

        var membershipStatuses = new[] { "member", "leader", "pending" };
        var membershipQuery = db.GroupMembers
            .AsNoTracking()
            .Where(gm => membershipStatuses.Contains(gm.Status));
        if (resolvedSemesterId.HasValue)
            membershipQuery = membershipQuery.Where(gm => gm.SemesterId == resolvedSemesterId.Value);
        var memberUserIdsQuery = membershipQuery
            .Select(gm => gm.UserId)
            .Distinct();

        var studentUserIdsQuery = db.UserRoles
            .AsNoTracking()
            .Where(ur => ur.Role.Name.ToLower() == "student")
            .Select(ur => ur.UserId)
            .Distinct();
        if (resolvedSemesterId.HasValue)
        {
            var semesterStudentIds = db.StudentSemesters
                .AsNoTracking()
                .Where(ss => ss.SemesterId == resolvedSemesterId.Value)
                .Select(ss => ss.UserId)
                .Distinct();
            studentUserIdsQuery = studentUserIdsQuery.Where(id => semesterStudentIds.Contains(id));
        }

        var studentsWithoutGroup = await studentUserIdsQuery
            .Where(studentId => !memberUserIdsQuery.Contains(studentId))
            .CountAsync(ct);

        return new ModeratorDashboardStatsDto(
            totalGroups,
            groupsWithoutTopic,
            groupsWithoutMember,
            studentsWithoutGroup,
            resolvedSemesterId,
            semesterLabel);
    }

    private static string? BuildSemesterLabel(string? season, int? year)
    {
        if (string.IsNullOrWhiteSpace(season) && !year.HasValue)
            return null;

        return year.HasValue
            ? $"{season ?? string.Empty} {year.Value}".Trim()
            : season;
    }
}
