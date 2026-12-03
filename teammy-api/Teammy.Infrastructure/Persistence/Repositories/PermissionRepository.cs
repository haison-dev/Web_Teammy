using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class PermissionRepository(AppDbContext db, IMemoryCache cache) : IPermissionRepository
{
    private static string CacheKey(string roleName) => $"role-permissions:{roleName.ToLowerInvariant()}";

    public async Task<IReadOnlySet<string>> GetGrantedKeysAsync(string roleName, CancellationToken ct)
    {
        // Bộ nhớ đệm theo tiến trình API; được xóa khi admin lưu thay đổi.
        if (cache.TryGetValue(CacheKey(roleName), out IReadOnlySet<string>? cached) && cached is not null)
            return cached;

        var keys = (await db.RolePermissions.AsNoTracking()
                .Where(rp => rp.Role.Name == roleName && !rp.Permission.IsDeprecated)
                .Select(rp => rp.PermissionKey)
                .ToListAsync(ct))
            .ToHashSet();

        cache.Set(CacheKey(roleName), (IReadOnlySet<string>)keys, TimeSpan.FromMinutes(10));
        return keys;
    }

    public async Task ReplaceGrantedKeysAsync(string roleName, IReadOnlyCollection<string> keys, CancellationToken ct)
    {
        await using (var tx = await db.BeginOwnedTransactionAsync(ct))
        {
            var roleId = await db.Roles.Where(r => r.Name == roleName).Select(r => r.RoleId).SingleAsync(ct);
            await db.RolePermissions.Where(rp => rp.RoleId == roleId).ExecuteDeleteAsync(ct);
            db.RolePermissions.AddRange(keys.Select(key => new RolePermission { RoleId = roleId, PermissionKey = key }));
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }

        cache.Remove(CacheKey(roleName));
    }

    public async Task<IReadOnlySet<string>> GetDeprecatedKeysAsync(CancellationToken ct)
        => (await db.Permissions.AsNoTracking()
                .Where(p => p.IsDeprecated)
                .Select(p => p.PermissionKey)
                .ToListAsync(ct))
            .ToHashSet();
}
