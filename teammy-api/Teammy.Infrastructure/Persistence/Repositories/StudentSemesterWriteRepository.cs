using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class StudentSemesterWriteRepository(AppDbContext db) : IStudentSemesterWriteRepository
{
    public async Task SetCurrentSemesterAsync(Guid userId, Guid semesterId, CancellationToken ct)
    {
        var current = await db.StudentSemesters
            .FirstOrDefaultAsync(x => x.UserId == userId && x.IsCurrent, ct);
        if (current is not null && current.SemesterId == semesterId)
            return;
        if (current is not null)
            current.IsCurrent = false;

        var existing = await db.StudentSemesters
            .FirstOrDefaultAsync(x => x.UserId == userId && x.SemesterId == semesterId, ct);

        if (existing is null)
        {
            db.StudentSemesters.Add(new StudentSemester
            {
                UserId = userId,
                SemesterId = semesterId,
                IsCurrent = true,
                CreatedAt = DateTime.UtcNow
            });
        }
        else
        {
            existing.IsCurrent = true;
        }

        await db.SaveChangesAsync(ct);
    }
}
