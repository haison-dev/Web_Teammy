using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class StudentSemesterReadOnlyQueries(AppDbContext db) : IStudentSemesterReadOnlyQueries
{
    public async Task<IReadOnlyList<EnrollmentCandidateDto>> SearchCandidatesAsync(Guid semesterId, string keyword, CancellationToken ct)
        => await (from user in db.Users.AsNoTracking()
                  where user.IsActive && user.UserRoles.Any(role => role.Role.Name == "student")
                      && (user.DisplayName.Contains(keyword) || user.Email.Contains(keyword)
                          || (user.StudentCode != null && user.StudentCode.Contains(keyword)))
                  from current in db.StudentSemesters.Where(link => link.UserId == user.UserId && link.IsCurrent).DefaultIfEmpty()
                  where current == null || current.SemesterId != semesterId
                  orderby user.DisplayName, user.Email, user.UserId
                  select new EnrollmentCandidateDto(user.UserId, user.Email, user.DisplayName, user.StudentCode,
                      current == null ? null : current.SemesterId, current == null ? null : current.Semester.Season,
                      current == null ? null : current.Semester.Year))
            .Take(30).ToListAsync(ct);

    public Task<Guid?> GetCurrentSemesterIdAsync(Guid userId, CancellationToken ct)
        => db.StudentSemesters.AsNoTracking()
            .Where(x => x.UserId == userId && x.IsCurrent)
            .Select(x => (Guid?)x.SemesterId)
            .FirstOrDefaultAsync(ct);

    public Task<bool> HasOpenGroupInOtherSemesterAsync(Guid userId, Guid semesterId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking().AnyAsync(m => m.UserId == userId && m.SemesterId != semesterId
            && (m.Status == "pending" || m.Status == "member" || m.Status == "leader") && m.Group.Status != "closed", ct);

    public async Task<IReadOnlyList<SemesterStudentDto>> ListStudentsAsync(Guid semesterId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return await (from link in db.StudentSemesters.AsNoTracking()
                      join user in db.Users on link.UserId equals user.UserId
                      where link.SemesterId == semesterId && user.UserRoles.Any(role => role.Role.Name == "student")
                      orderby user.DisplayName, user.Email
                      select new SemesterStudentDto(user.UserId, user.Email, user.DisplayName, user.StudentCode,
                          link.IsCurrent, user.IsActive,
                          user.PasswordHash == null ? "not_issued"
                              : !user.MustChangePassword ? "ready"
                              : user.TempPasswordExpiresAt <= now ? "expired"
                              : "temporary",
                          user.TempPasswordExpiresAt))
            .ToListAsync(ct);
    }
}
