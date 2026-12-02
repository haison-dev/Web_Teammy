using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MajorReadOnlyQueries(AppDbContext db) : IMajorReadOnlyQueries
{
    public async Task<IReadOnlyList<string>> GetAllMajorNamesAsync(CancellationToken ct)
        => await db.Majors.AsNoTracking().OrderBy(m => m.MajorName).Select(m => m.MajorName).ToListAsync(ct);

    public async Task<Guid?> FindMajorIdByNameAsync(string majorName, CancellationToken ct)
        => await db.Majors.AsNoTracking()
               .Where(m => m.MajorName.ToLower() == majorName.ToLower())
               .Select(m => (Guid?)m.MajorId)
               .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<(Guid MajorId, string MajorName)>> ListAsync(CancellationToken ct)
        => await db.Majors.AsNoTracking()
               .OrderBy(m => m.MajorName)
               .Select(m => new ValueTuple<Guid, string>(m.MajorId, m.MajorName))
               .ToListAsync(ct);

    public async Task<(Guid MajorId, string MajorName)?> GetAsync(Guid id, CancellationToken ct)
        => await db.Majors.AsNoTracking()
               .Where(m => m.MajorId == id)
               .Select(m => new ValueTuple<Guid, string>(m.MajorId, m.MajorName))
               .FirstOrDefaultAsync(ct)
               .ContinueWith(t => t.Result == default ? (ValueTuple<Guid, string>?)null : t.Result, ct);
}
