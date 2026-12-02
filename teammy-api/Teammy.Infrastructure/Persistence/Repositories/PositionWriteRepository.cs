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
        var exists = await db.PositionLists
            .AnyAsync(p => p.MajorId == majorId && p.PositionName.ToLower() == normalized.ToLower(), ct);
        if (exists)
            throw new ConflictException("Vị trí đã tồn tại trong chuyên ngành này.");

        var entity = new PositionList
        {
            PositionId = Guid.NewGuid(),
            MajorId = majorId,
            PositionName = normalized,
            CreatedAt = DateTime.UtcNow
        };

        db.PositionLists.Add(entity);
        await db.SaveChangesAsync(ct);
        return entity.PositionId;
    }

    public async Task UpdateAsync(Guid positionId, Guid majorId, string positionName, CancellationToken ct)
    {
        if (positionId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp positionId.");
        if (majorId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp majorId.");
        if (string.IsNullOrWhiteSpace(positionName))
            throw new BadRequestException("Vui lòng nhập positionName.");

        var entity = await db.PositionLists
            .FirstOrDefaultAsync(p => p.PositionId == positionId, ct)
            ?? throw new NotFoundException("Không tìm thấy vị trí.");

        var normalized = positionName.Trim();
        var exists = await db.PositionLists
            .AnyAsync(p => p.PositionId != positionId
                           && p.MajorId == majorId
                           && p.PositionName.ToLower() == normalized.ToLower(), ct);
        if (exists)
            throw new ConflictException("Vị trí đã tồn tại trong chuyên ngành này.");

        entity.MajorId = majorId;
        entity.PositionName = normalized;
        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid positionId, CancellationToken ct)
    {
        var entity = await db.PositionLists
            .FirstOrDefaultAsync(p => p.PositionId == positionId, ct);
        if (entity is null)
            return;

        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        await db.Users.Where(u => u.DesiredPositionId == positionId)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.DesiredPositionId, (Guid?)null), ct);

        db.PositionLists.Remove(entity);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}
