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
        var exists = await db.majors.AnyAsync(m => m.major_name.ToLower() == name.ToLower(), ct);
        if (exists) throw new ConflictException("Tên chuyên ngành đã tồn tại.");

        var e = new major { major_id = Guid.NewGuid(), major_name = name.Trim() };
        db.majors.Add(e);
        await db.SaveChangesAsync(ct);
        return e.major_id;
    }

    public async Task UpdateAsync(Guid id, string name, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new BadRequestException("Vui lòng nhập tên.");
        var e = await db.majors.FirstOrDefaultAsync(x => x.major_id == id, ct)
              ?? throw new NotFoundException("Không tìm thấy chuyên ngành.");
        if (!string.Equals(e.major_name, name, StringComparison.Ordinal))
        {
            var exists = await db.majors.AnyAsync(m => m.major_id != id && m.major_name.ToLower() == name.ToLower(), ct);
            if (exists) throw new ConflictException("Tên chuyên ngành đã tồn tại.");
        }
        e.major_name = name.Trim();
        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var e = await db.majors.FirstOrDefaultAsync(x => x.major_id == id, ct)
              ?? throw new NotFoundException("Không tìm thấy chuyên ngành.");
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.users
            .Where(u => u.desired_position_id != null
                && db.position_lists.Any(p => p.position_id == u.desired_position_id && p.major_id == id))
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.desired_position_id, (Guid?)null), ct);
        await db.users.Where(u => u.major_id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.major_id, (Guid?)null), ct);
        await db.topics.Where(t => t.major_id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.major_id, (Guid?)null), ct);
        await db.groups.Where(g => g.major_id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(g => g.major_id, (Guid?)null), ct);
        await db.recruitment_posts.Where(p => p.major_id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.major_id, (Guid?)null), ct);

        db.majors.Remove(e);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}

