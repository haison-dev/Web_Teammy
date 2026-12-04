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

        // Nhóm đã đóng (kể cả nhóm bị giải tán hoặc gộp) không còn cần điều phối nên không đếm.
        var groupsQuery = db.Groups
            .AsNoTracking()
            .Where(g => g.Status != "closed");
        if (resolvedSemesterId.HasValue)
            groupsQuery = groupsQuery.Where(g => g.SemesterId == resolvedSemesterId.Value);

        var totalGroups = await groupsQuery.CountAsync(ct);
        var groupsWithoutTopic = await groupsQuery.Where(g => g.TopicId == null).CountAsync(ct);

        // Nhóm đang tuyển và còn chỗ nhận thêm thành viên.
        var memberStatuses = new[] { "member", "leader", "pending" };
        var groupsWithoutMember = await groupsQuery
            .Where(g => g.Status == "recruiting")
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
