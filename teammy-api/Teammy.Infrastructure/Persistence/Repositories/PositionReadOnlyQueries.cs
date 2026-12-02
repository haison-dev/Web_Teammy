using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class PositionReadOnlyQueries : IPositionReadOnlyQueries
{
    private readonly AppDbContext _db;

    public PositionReadOnlyQueries(AppDbContext db)
    {
        _db = db;
    }

    public Task<Guid?> FindPositionIdByNameAsync(Guid majorId, string positionName, CancellationToken ct)
    {
        if (majorId == Guid.Empty) return Task.FromResult<Guid?>(null);
        if (string.IsNullOrWhiteSpace(positionName)) return Task.FromResult<Guid?>(null);

        var normalized = positionName.Trim().ToLowerInvariant();
        return _db.PositionLists.AsNoTracking()
            .Where(p => p.MajorId == majorId && p.PositionName.ToLower() == normalized)
            .Select(p => (Guid?)p.PositionId)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<(Guid PositionId, string PositionName)>> ListByMajorAsync(Guid majorId, CancellationToken ct)
    {
        if (majorId == Guid.Empty) return Array.Empty<(Guid, string)>();

        var rows = await _db.PositionLists.AsNoTracking()
            .Where(p => p.MajorId == majorId)
            .OrderBy(p => p.PositionName)
            .Select(p => new { p.PositionId, p.PositionName })
            .ToListAsync(ct);

        return rows.Select(r => (r.PositionId, r.PositionName)).ToList();
    }
}
