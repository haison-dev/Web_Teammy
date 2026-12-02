using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class RoleReadOnlyQueries(AppDbContext db) : IRoleReadOnlyQueries
{
    public async Task<IReadOnlyList<string>> GetAllRoleNamesAsync(CancellationToken ct)
        => await db.Roles.AsNoTracking().OrderBy(r => r.Name).Select(r => r.Name).ToListAsync(ct);

    public async Task<Guid?> GetRoleIdByNameAsync(string roleName, CancellationToken ct)
        => await db.Roles.AsNoTracking()
               .Where(r => r.Name.ToLower() == roleName.ToLower())
               .Select(r => (Guid?)r.RoleId)
               .FirstOrDefaultAsync(ct);
}
