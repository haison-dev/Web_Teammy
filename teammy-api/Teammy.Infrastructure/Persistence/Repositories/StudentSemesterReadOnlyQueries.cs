using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class StudentSemesterReadOnlyQueries(AppDbContext db) : IStudentSemesterReadOnlyQueries
{
    public Task<Guid?> GetCurrentSemesterIdAsync(Guid userId, CancellationToken ct)
        => db.StudentSemesters.AsNoTracking()
            .Where(x => x.UserId == userId && x.IsCurrent)
            .Select(x => (Guid?)x.SemesterId)
            .FirstOrDefaultAsync(ct);
}
