using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MajorWriteRepository(AppDbContext db) : IMajorWriteRepository
{
    public async Task<Guid> CreateAsync(string name, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new BadRequestException("Vui lòng nhập tên.");
        var exists = await db.Majors.AnyAsync(m => m.MajorName.ToLower() == name.ToLower(), ct);
        if (exists) throw new ConflictException("Tên chuyên ngành đã tồn tại.");

        var e = new Major { MajorId = Guid.NewGuid(), MajorName = name.Trim() };
        db.Majors.Add(e);
        await db.SaveChangesAsync(ct);
        return e.MajorId;
    }

    public async Task UpdateAsync(Guid id, string name, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new BadRequestException("Vui lòng nhập tên.");
        var e = await db.Majors.FirstOrDefaultAsync(x => x.MajorId == id, ct)
              ?? throw new NotFoundException("Không tìm thấy chuyên ngành.");
        if (!string.Equals(e.MajorName, name, StringComparison.Ordinal))
        {
            var exists = await db.Majors.AnyAsync(m => m.MajorId != id && m.MajorName.ToLower() == name.ToLower(), ct);
            if (exists) throw new ConflictException("Tên chuyên ngành đã tồn tại.");
        }
        e.MajorName = name.Trim();
        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var e = await db.Majors.FirstOrDefaultAsync(x => x.MajorId == id, ct)
              ?? throw new NotFoundException("Không tìm thấy chuyên ngành.");
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        await db.Users
            .Where(u => u.DesiredPositionId != null
                && db.PositionLists.Any(p => p.PositionId == u.DesiredPositionId && p.MajorId == id))
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.DesiredPositionId, (Guid?)null), ct);
        await db.Users.Where(u => u.MajorId == id)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.MajorId, (Guid?)null), ct);
        await db.Topics.Where(t => t.MajorId == id)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.MajorId, (Guid?)null), ct);
        await db.Groups.Where(g => g.MajorId == id)
            .ExecuteUpdateAsync(s => s.SetProperty(g => g.MajorId, (Guid?)null), ct);
        await db.RecruitmentPosts.Where(p => p.MajorId == id)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.MajorId, (Guid?)null), ct);

        db.Majors.Remove(e);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}

