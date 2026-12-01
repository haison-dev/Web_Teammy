using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class PositionWriteRepository(AppDbContext db) : IPositionWriteRepository
{
    public async Task<Guid> CreateAsync(Guid majorId, string positionName, CancellationToken ct)
    {
        if (majorId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp majorId.");
        if (string.IsNullOrWhiteSpace(positionName))
            throw new BadRequestException("Vui lòng nhập positionName.");

        var normalized = positionName.Trim();
        var exists = await db.position_lists
            .AnyAsync(p => p.major_id == majorId && p.position_name.ToLower() == normalized.ToLower(), ct);
        if (exists)
            throw new ConflictException("Vị trí đã tồn tại trong chuyên ngành này.");

        var entity = new position_list
        {
            position_id = Guid.NewGuid(),
            major_id = majorId,
            position_name = normalized,
            created_at = DateTime.UtcNow
        };

        db.position_lists.Add(entity);
        await db.SaveChangesAsync(ct);
        return entity.position_id;
    }

    public async Task UpdateAsync(Guid positionId, Guid majorId, string positionName, CancellationToken ct)
    {
        if (positionId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp positionId.");
        if (majorId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp majorId.");
        if (string.IsNullOrWhiteSpace(positionName))
            throw new BadRequestException("Vui lòng nhập positionName.");

        var entity = await db.position_lists
            .FirstOrDefaultAsync(p => p.position_id == positionId, ct)
            ?? throw new NotFoundException("Không tìm thấy vị trí.");

        var normalized = positionName.Trim();
        var exists = await db.position_lists
            .AnyAsync(p => p.position_id != positionId
                           && p.major_id == majorId
                           && p.position_name.ToLower() == normalized.ToLower(), ct);
        if (exists)
            throw new ConflictException("Vị trí đã tồn tại trong chuyên ngành này.");

        entity.major_id = majorId;
        entity.position_name = normalized;
        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid positionId, CancellationToken ct)
    {
        var entity = await db.position_lists
            .FirstOrDefaultAsync(p => p.position_id == positionId, ct);
        if (entity is null)
            return;

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.users.Where(u => u.desired_position_id == positionId)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.desired_position_id, (Guid?)null), ct);

        db.position_lists.Remove(entity);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}
