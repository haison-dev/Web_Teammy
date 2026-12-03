using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class StudentSemesterWriteRepository(AppDbContext db) : IStudentSemesterWriteRepository
{
    public async Task SetCurrentSemesterAsync(Guid userId, Guid semesterId, CancellationToken ct)
    {
        await using var transaction = await db.BeginOwnedTransactionAsync(ct);
        var existing = await db.StudentSemesters
            .FirstOrDefaultAsync(x => x.UserId == userId && x.SemesterId == semesterId, ct);
        if (existing?.IsCurrent == true)
            return;

        // Tắt học kỳ cũ trước khi bật kỳ mới để giữ ràng buộc mỗi sinh viên có tối đa một kỳ hiện tại.
        await db.StudentSemesters.Where(link => link.UserId == userId && link.IsCurrent && link.SemesterId != semesterId)
            .ExecuteUpdateAsync(update => update.SetProperty(link => link.IsCurrent, false), ct);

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
        await transaction.CommitAsync(ct);
    }
}
