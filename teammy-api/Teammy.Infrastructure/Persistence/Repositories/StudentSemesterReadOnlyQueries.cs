using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class StudentSemesterReadOnlyQueries(AppDbContext db) : IStudentSemesterReadOnlyQueries
{
    public Task<Guid?> GetCurrentSemesterIdAsync(Guid userId, CancellationToken ct)
        => db.StudentSemesters.AsNoTracking()
            .Where(x => x.UserId == userId && x.IsCurrent)
            .Select(x => (Guid?)x.SemesterId)
            .FirstOrDefaultAsync(ct);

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
