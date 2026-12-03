using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Authorization.Dtos;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Domain.Authorization;

namespace Teammy.Application.Authorization.Services;

public sealed class PermissionService(
    IPermissionRepository repository,
    IRoleReadOnlyQueries roles,
    IActivityLogService activity,
    IPermissionsNotifier notifier) : IPermissionService
{
    private static readonly Dictionary<string, PermissionDefinition> Catalog =
        Permissions.All.ToDictionary(p => p.Key);

    public async Task<IReadOnlySet<string>> GetForRoleAsync(string role, CancellationToken ct)
    {
        var granted = await repository.GetGrantedKeysAsync(role, ct);
        if (!IsAdmin(role))
            return granted;

        // Quyền khóa của admin luôn có, kể cả khi dữ liệu bị sửa tay.
        return granted.Union(Permissions.All.Where(p => p.LockedForAdmin).Select(p => p.Key)).ToHashSet();
    }

    public async Task<bool> HasRoleAsync(string role, string key, CancellationToken ct)
        => (await GetForRoleAsync(role, ct)).Contains(key);

    public async Task<bool> HasAsync(Guid userId, string key, CancellationToken ct)
        => await roles.GetUserRoleNameAsync(userId, ct) is { } role && await HasRoleAsync(role, key, ct);

    public async Task<bool> IsAdminAsync(Guid userId, CancellationToken ct)
        => await roles.GetUserRoleNameAsync(userId, ct) is { } role && IsAdmin(role);

    public async Task EnsureAsync(Guid userId, string key, CancellationToken ct)
    {
        if (!await HasAsync(userId, key, ct))
            throw new ForbiddenException("Bạn không có quyền thực hiện thao tác này.");
    }

    public async Task EnsureCanActOnAccountAsync(Guid actorId, Guid targetUserId, CancellationToken ct)
    {
        var actorRole = await roles.GetUserRoleNameAsync(actorId, ct)
            ?? throw new UnauthenticatedException("Phiên đăng nhập không hợp lệ.");
        if (IsAdmin(actorRole))
            return;

        var targetRole = await roles.GetUserRoleNameAsync(targetUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        if (!string.Equals(targetRole, RoleNames.Student, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenException("Bạn chỉ được thao tác trên tài khoản sinh viên.");
    }

    public Task<IReadOnlyList<PermissionModuleDto>> GetCatalogAsync(CancellationToken ct)
    {
        IReadOnlyList<PermissionModuleDto> modules = Permissions.All
            .GroupBy(p => p.Module)
            .Select(g => new PermissionModuleDto(g.Key,
                g.Select(p => new PermissionDto(p.Key, p.Name, p.Description, p.LockedForAdmin, p.AdminOnly)).ToList()))
            .ToList();
        return Task.FromResult(modules);
    }

    public async Task<RolePermissionsDto> GetRolePermissionsAsync(string role, CancellationToken ct)
    {
        var name = NormalizeRole(role);
        return ToDto(name, await GetForRoleAsync(name, ct));
    }

    public async Task<RolePermissionsDto> SetRolePermissionsAsync(
        string role, IReadOnlyList<string> keys, Guid actorId, CancellationToken ct)
    {
        var name = NormalizeRole(role);
        var requested = keys.Select(k => k?.Trim() ?? string.Empty).ToHashSet();
        var deprecated = await repository.GetDeprecatedKeysAsync(ct);

        foreach (var key in requested)
        {
            if (!Catalog.TryGetValue(key, out var definition) || deprecated.Contains(key))
                throw new BadRequestException($"Quyền \"{key}\" không tồn tại.");
            if (definition.AdminOnly && !IsAdmin(name))
                throw new BadRequestException($"Quyền \"{definition.Name}\" chỉ giao được cho quản trị viên.");
        }

        if (IsAdmin(name))
        {
            var missing = Permissions.All.Where(p => p.LockedForAdmin && !requested.Contains(p.Key)).ToList();
            if (missing.Count > 0)
                throw new BadRequestException(
                    $"Không được bỏ quyền khóa của quản trị viên: {string.Join(", ", missing.Select(p => p.Name))}.");
        }

        var before = await GetForRoleAsync(name, ct);
        await repository.ReplaceGrantedKeysAsync(name, requested, ct);
        var after = await GetForRoleAsync(name, ct);

        await LogAsync(actorId, name, "ROLE_PERMISSIONS_UPDATED", "Đã cập nhật quyền hạn của vai trò.", before, after, ct);
        await notifier.PermissionsChangedAsync(ct);
        return ToDto(name, after);
    }

    public Task<RolePermissionsDto> ResetRolePermissionsAsync(string role, Guid actorId, CancellationToken ct)
    {
        var name = NormalizeRole(role);
        return SetRolePermissionsAsync(name, Permissions.Defaults[name], actorId, ct);
    }

    private async Task LogAsync(
        Guid actorId, string role, string action, string message,
        IReadOnlySet<string> before, IReadOnlySet<string> after, CancellationToken ct)
    {
        await activity.LogAsync(new ActivityLogCreateRequest(actorId, "role", action)
        {
            Message = $"{message} Vai trò: {role}.",
            Metadata = new
            {
                Role = role,
                Added = after.Except(before).Order().ToArray(),
                Removed = before.Except(after).Order().ToArray()
            }
        }, ct);
    }

    private static string NormalizeRole(string role)
    {
        var name = role?.Trim().ToLowerInvariant() ?? string.Empty;
        return RoleNames.All.Contains(name) ? name : throw new NotFoundException("Không tìm thấy vai trò.");
    }

    private static bool IsAdmin(string role) => string.Equals(role, RoleNames.Admin, StringComparison.OrdinalIgnoreCase);

    private static RolePermissionsDto ToDto(string role, IReadOnlySet<string> keys)
        => new(role, keys.Order().ToList());
}
