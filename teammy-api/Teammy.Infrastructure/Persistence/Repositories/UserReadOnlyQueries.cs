using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using Teammy.Application.Auth.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Matching;
using Teammy.Application.Users.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class UserReadOnlyQueries : IUserReadOnlyQueries
{
    private readonly AppDbContext _db;
    public UserReadOnlyQueries(AppDbContext db) => _db = db;

    public async Task<CurrentUserDto?> GetCurrentUserAsync(Guid userId, CancellationToken ct)
    {
        var user = await _db.Users.AsNoTracking()
            .Include(u => u.Major)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct);

        if (user is null) return null;

        var roles = await (from ur in _db.UserRoles.AsNoTracking()
                           join r in _db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
                           where ur.UserId == userId
                           select new UserRoleDto(ur.RoleId, r.Name))
            .ToListAsync(ct);

        var primaryRole = roles.Count > 0 ? roles[0].Name : "student";

        JsonElement? skills = null;
        if (!string.IsNullOrWhiteSpace(user.Skills))
        {
            try
            {
                using var doc = JsonDocument.Parse(user.Skills);
                skills = doc.RootElement.Clone();
            }
            catch (JsonException)
            {
                // Bỏ qua JSON sai định dạng
            }
        }

        var major = user.Major is null
            ? null
            : new MajorSummaryDto(user.Major.MajorId, user.Major.MajorName);

        CurrentUserSemesterDto? semester = null;
        var currentSemesterId = await _db.StudentSemesters.AsNoTracking()
            .Where(s => s.UserId == user.UserId && s.IsCurrent)
            .Select(s => (Guid?)s.SemesterId)
            .FirstOrDefaultAsync(ct);

        if (currentSemesterId.HasValue)
        {
            var sem = await _db.Semesters.AsNoTracking()
                .FirstOrDefaultAsync(s => s.SemesterId == currentSemesterId.Value, ct);
            if (sem is not null)
            {
                semester = new CurrentUserSemesterDto(
                    sem.SemesterId,
                    sem.Season ?? string.Empty,
                    sem.Year ?? 0,
                    sem.StartDate ?? default,
                    sem.EndDate ?? default,
                    sem.IsActive);
            }
        }

        return new CurrentUserDto(
            user.UserId,
            user.Email!,
            user.DisplayName!,
            user.AvatarUrl,
            user.EmailVerified,
            user.SkillsCompleted,
            user.IsActive,
            primaryRole,
            roles,
            user.Phone,
            user.StudentCode,
            user.Gender,
            user.MajorId,
            major,
            semester,
            skills,
            user.CreatedAt,
            user.UpdatedAt,
            user.PortfolioUrl,
            user.MustChangePassword
        );
    }

    public async Task<UserProfileDto?> GetProfileAsync(Guid userId, CancellationToken ct)
    {
        var query =
            from u in _db.Users
            join m in _db.Majors on u.MajorId equals m.MajorId into mj
            from m in mj.DefaultIfEmpty()
            join p in _db.PositionLists on u.DesiredPositionId equals p.PositionId into pj
            from p in pj.DefaultIfEmpty()
            where u.UserId == userId
            select new { User = u, MajorName = m.MajorName, DesiredPositionName = p.PositionName };

        var row = await query.AsNoTracking().FirstOrDefaultAsync(ct);
        if (row is null) return null;

        JsonElement? skills = null;
        if (!string.IsNullOrWhiteSpace(row.User.Skills))
        {
            try
            {
                using var doc = JsonDocument.Parse(row.User.Skills);
                skills = doc.RootElement.Clone();
            }
            catch (JsonException)
            {
                // Bỏ qua JSON sai định dạng, coi như null
            }
        }

        var role = PickPrimaryRole(await _db.UserRoles.AsNoTracking()
            .Where(ur => ur.UserId == userId)
            .Select(ur => ur.Role.Name)
            .ToListAsync(ct));

        StaffProfileDto? staff = null;
        if (role != "student")
        {
            var sp = await _db.StaffProfiles.AsNoTracking().FirstOrDefaultAsync(x => x.UserId == userId, ct);
            staff = new StaffProfileDto(
                sp?.AcademicTitle,
                sp?.Department,
                GroupReadOnlyQueries.ParseSkills(sp?.ResearchAreas) ?? [],
                sp?.Bio,
                sp?.OfficeHours);
        }

        return new UserProfileDto(
            row.User.UserId,
            row.User.Email!,
            row.User.DisplayName!,
            row.User.Phone,
            row.User.Gender,
            row.User.StudentCode,
            row.User.MajorId,
            row.MajorName,
            row.User.Gpa,
            row.User.DesiredPositionId,
            row.DesiredPositionName,
            skills,
            row.User.SkillsCompleted,
            row.User.AvatarUrl,
            row.User.PortfolioUrl,
            role,
            staff,
            SkillData.ParseLevels(row.User.SkillLevels)
        );
    }

    // Người có nhiều vai trò hiển thị theo vai trò cao nhất.
    private static readonly string[] RolePriority = ["admin", "moderator", "mentor", "student"];

    internal static string PickPrimaryRole(IReadOnlyCollection<string> roleNames)
    {
        var names = roleNames.Select(n => n.Trim().ToLowerInvariant()).ToHashSet();
        return RolePriority.FirstOrDefault(names.Contains) ?? "student";
    }

    public async Task<IReadOnlyList<UserSearchDto>> SearchInvitableAsync(
        string? query,
        Guid semesterId,
        Guid? majorId,
        bool requireStudentRole,
        int limit,
        CancellationToken ct)
    {
        if (limit <= 0 || limit > 100)
            limit = 20;

        var term = (query ?? string.Empty).Trim();
        var statuses = new[] { "pending", "member", "leader" };

        var q =
            from u in _db.Users.AsNoTracking()
            join ur in _db.UserRoles.AsNoTracking() on u.UserId equals ur.UserId into urj
            from ur in urj.DefaultIfEmpty()
            join r in _db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId into rj
            from r in rj.DefaultIfEmpty()
            where u.IsActive
            where !majorId.HasValue || u.MajorId == majorId
            where !requireStudentRole || (r != null && r.Name == "student")
            where string.IsNullOrEmpty(term)
                  || EF.Functions.Like(u.Email, "%" + term + "%")
                  || EF.Functions.Like(u.DisplayName!, "%" + term + "%")
            orderby u.DisplayName
            select new UserSearchDto(
                u.UserId,
                u.Email!,
                u.DisplayName!,
                u.AvatarUrl,
                u.EmailVerified,
                u.MajorId,
                _db.GroupMembers.Any(m =>
                    m.UserId == u.UserId
                    && m.SemesterId == semesterId
                    && statuses.Contains(m.Status))
            );

        var result = await q.Distinct().Take(limit).ToListAsync(ct);
        return result;
    }

    public async Task<IReadOnlyList<AdminUserListItemDto>> GetAllForAdminAsync(CancellationToken ct)
    {
        var q =
            from u in _db.Users
            join ur in _db.UserRoles on u.UserId equals ur.UserId into urj
            from ur in urj.DefaultIfEmpty()
            join r in _db.Roles on ur.RoleId equals r.RoleId into rj
            from r in rj.DefaultIfEmpty()
            join m in _db.Majors on u.MajorId equals m.MajorId into mj
            from m in mj.DefaultIfEmpty()
            join ss in _db.StudentSemesters on u.UserId equals ss.UserId into ssj
            from ss in ssj.Where(x => x.IsCurrent).DefaultIfEmpty()
            join s in _db.Semesters on ss.SemesterId equals s.SemesterId into sj
            from s in sj.DefaultIfEmpty()
            orderby u.CreatedAt descending
            select new AdminUserListItemDto(
                u.UserId,
                u.Email!,
                u.DisplayName!,
                u.AvatarUrl,
                r.Name ?? "student",
                u.EmailVerified,
                u.IsActive,
                u.MajorId,
                m.MajorName,
                u.StudentCode,
                u.Gender,
                u.Gpa,
                s == null ? null : s.SemesterId,
                s == null
                    ? null
                    : new AdminUserSemesterDto(
                        s.SemesterId,
                        s.Season ?? string.Empty,
                        s.Year ?? 0,
                        s.StartDate ?? default,
                        s.EndDate ?? default,
                        s.IsActive),
                u.CreatedAt,
                u.PortfolioUrl
            );

        return await q.AsNoTracking().ToListAsync(ct);
    }

    public async Task<AdminUserDetailDto?> GetAdminDetailAsync(Guid userId, CancellationToken ct)
    {
        var q =
            from u in _db.Users
            join ur in _db.UserRoles on u.UserId equals ur.UserId into urj
            from ur in urj.DefaultIfEmpty()
            join r in _db.Roles on ur.RoleId equals r.RoleId into rj
            from r in rj.DefaultIfEmpty()
            join m in _db.Majors on u.MajorId equals m.MajorId into mj
            from m in mj.DefaultIfEmpty()
            join ss in _db.StudentSemesters on u.UserId equals ss.UserId into ssj
            from ss in ssj.Where(x => x.IsCurrent).DefaultIfEmpty()
            join s in _db.Semesters on ss.SemesterId equals s.SemesterId into sj
            from s in sj.DefaultIfEmpty()
            where u.UserId == userId
            select new AdminUserDetailDto(
                u.UserId,
                u.Email!,
                u.DisplayName!,
                u.AvatarUrl,
                r.Name ?? "student",
                u.EmailVerified,
                u.IsActive,
                u.MajorId,
                m.MajorName,
                u.StudentCode,
                u.Gender,
                u.Gpa,
                s == null
                    ? null
                    : new AdminUserSemesterDto(
                        s.SemesterId,
                        s.Season ?? string.Empty,
                        s.Year ?? 0,
                        s.StartDate ?? default,
                        s.EndDate ?? default,
                        s.IsActive),
                u.SkillsCompleted,
                u.CreatedAt,
                u.UpdatedAt,
                u.PortfolioUrl
            );

        return await q.AsNoTracking().FirstOrDefaultAsync(ct);
    }
    public async Task<AdminUserDetailDto?> GetByStudentCodeAsync(string studentCode, CancellationToken ct)
    {
        var q =
            from u in _db.Users.AsNoTracking()
            join ur in _db.UserRoles.AsNoTracking() on u.UserId equals ur.UserId
            join r in _db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
            join m in _db.Majors on u.MajorId equals m.MajorId into mj
            from m in mj.DefaultIfEmpty()
            join ss in _db.StudentSemesters.AsNoTracking() on u.UserId equals ss.UserId into ssj
            from ss in ssj.Where(x => x.IsCurrent).DefaultIfEmpty()
            join s in _db.Semesters.AsNoTracking() on ss.SemesterId equals s.SemesterId into sj
            from s in sj.DefaultIfEmpty()
            where u.StudentCode == studentCode
            select new AdminUserDetailDto(
                u.UserId,
                u.Email!,
                u.DisplayName!,
                u.AvatarUrl,
                r.Name ?? "student",
                u.EmailVerified,
                u.IsActive,
                u.MajorId,
                m.MajorName,
                u.StudentCode,
                u.Gender,
                u.Gpa,
                s == null
                    ? null
                    : new AdminUserSemesterDto(
                        s.SemesterId,
                        s.Season ?? string.Empty,
                        s.Year ?? 0,
                        s.StartDate ?? default,
                        s.EndDate ?? default,
                        s.IsActive),
                u.SkillsCompleted,
                u.CreatedAt,
                u.UpdatedAt,
                u.PortfolioUrl
            );

        return await q.AsNoTracking().FirstOrDefaultAsync(ct);
    }

    public Task<Guid?> GetUserIdByEmailAsync(string email, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(email))
            return Task.FromResult<Guid?>(null);

        var normalized = email.Trim().ToLowerInvariant();
        return _db.Users.AsNoTracking()
            .Where(u => u.Email != null && u.Email.ToLower() == normalized)
            .Select(u => (Guid?)u.UserId)
            .FirstOrDefaultAsync(ct);
    }
    public async Task<IReadOnlyList<AdminMajorStatsDto>> GetMajorStatsAsync(Guid semesterId, CancellationToken ct)
    {
        var activeStatuses = new[] { "member", "leader" };

        var majors = await _db.Majors.AsNoTracking()
            .OrderBy(m => m.MajorName)
            .Select(m => new { m.MajorId, Name = m.MajorName ?? "Unknown" })
            .ToListAsync(ct);

        if (majors.Count == 0)
            return Array.Empty<AdminMajorStatsDto>();

        var groupsByMajor = await (
            from g in _db.Groups.AsNoTracking()
            where g.SemesterId == semesterId && g.MajorId != null
            group g by g.MajorId!.Value into gg
            select new
            {
                MajorId = gg.Key,
                Count = gg.Count()
            }).ToDictionaryAsync(x => x.MajorId, x => x.Count, ct);

        var studentBase =
            from u in _db.Users.AsNoTracking()
            join ur in _db.UserRoles.AsNoTracking() on u.UserId equals ur.UserId
            join r in _db.Roles.AsNoTracking() on ur.RoleId equals r.RoleId
            where r.Name == "student" && u.MajorId != null
            select new { u.UserId, MajorId = u.MajorId!.Value };

        var studentsByMajor = await (
            from s in studentBase
            group s by s.MajorId into sg
            select new
            {
                MajorId = sg.Key,
                Count = sg.Select(x => x.UserId).Distinct().Count()
            }).ToDictionaryAsync(x => x.MajorId, x => x.Count, ct);

        var members = _db.GroupMembers
            .AsNoTracking()
            .Where(m => m.SemesterId == semesterId && activeStatuses.Contains(m.Status));

        var studentsWithoutGroup = await (
            from s in studentBase
            join gm in members on s.UserId equals gm.UserId into gmj
            from gm in gmj.DefaultIfEmpty()
            where gm == null
            group s by s.MajorId into sg
            select new
            {
                MajorId = sg.Key,
                Count = sg.Select(x => x.UserId).Distinct().Count()
            }).ToDictionaryAsync(x => x.MajorId, x => x.Count, ct);

        var result = majors
            .Select(m => new AdminMajorStatsDto(
                m.MajorId,
                m.Name,
                groupsByMajor.TryGetValue(m.MajorId, out var gCount) ? gCount : 0,
                studentsByMajor.TryGetValue(m.MajorId, out var sCount) ? sCount : 0,
                studentsWithoutGroup.TryGetValue(m.MajorId, out var swgCount) ? swgCount : 0))
            .ToList();

        return result;
    }
}
