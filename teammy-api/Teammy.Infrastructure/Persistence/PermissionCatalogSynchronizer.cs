using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Teammy.Domain.Authorization;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence;

/// <summary>
/// Khi khởi động, đồng bộ danh mục quyền trong code vào database: thêm quyền mới kèm mặc định,
/// cập nhật tên và mô tả, đánh dấu quyền đã bỏ. Quyền đã có không bị đổi phần tích chọn của admin.
/// </summary>
public sealed class PermissionCatalogSynchronizer(IServiceScopeFactory scopes, ILogger<PermissionCatalogSynchronizer> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken ct)
    {
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            if ((await db.Database.GetPendingMigrationsAsync(ct)).Any())
            {
                logger.LogWarning("Bỏ qua đồng bộ danh mục quyền vì database chưa cập nhật. Hãy chạy 'dotnet ef database update' trước.");
                return;
            }

            await SyncAsync(db, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Không có danh mục quyền thì mọi API có kiểm tra quyền đều trả 403; ghi log rõ để xử lý.
            logger.LogError(ex, "Không đồng bộ được danh mục quyền.");
        }
    }

    public Task StopAsync(CancellationToken ct) => Task.CompletedTask;

    internal static async Task SyncAsync(AppDbContext db, CancellationToken ct)
    {
        var existing = await db.Permissions.ToDictionaryAsync(p => p.PermissionKey, ct);
        var roles = await db.Roles.ToDictionaryAsync(r => r.Name, r => r.RoleId, ct);
        var catalogKeys = Permissions.All.Select(p => p.Key).ToHashSet();

        foreach (var definition in Permissions.All)
        {
            if (existing.TryGetValue(definition.Key, out var row))
            {
                row.Module = definition.Module;
                row.Name = definition.Name;
                row.Description = definition.Description;
                row.IsLockedForAdmin = definition.LockedForAdmin;
                row.IsDeprecated = false;
                continue;
            }

            db.Permissions.Add(new Permission
            {
                PermissionKey = definition.Key,
                Module = definition.Module,
                Name = definition.Name,
                Description = definition.Description,
                IsLockedForAdmin = definition.LockedForAdmin
            });

            // Quyền mới được cấp sẵn cho các vai trò mặc định.
            foreach (var (roleName, keys) in Permissions.Defaults)
            {
                if (keys.Contains(definition.Key) && roles.TryGetValue(roleName, out var roleId))
                    db.RolePermissions.Add(new RolePermission { RoleId = roleId, PermissionKey = definition.Key });
            }
        }

        foreach (var row in existing.Values.Where(p => !catalogKeys.Contains(p.PermissionKey)))
            row.IsDeprecated = true;

        await db.SaveChangesAsync(ct);
    }
}
