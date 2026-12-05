using Teammy.Application.Authorization.Dtos;
using Teammy.Application.Authorization.Services;

namespace Teammy.Tests.Authorization;

/// <summary>Bộ quyền theo vai trò giữ trong bộ nhớ; chỉ cài phần handler quyền cần dùng.</summary>
internal sealed class FakePermissionService(Dictionary<string, string[]> grants) : IPermissionService
{
    public Task<bool> HasRoleAsync(string role, string key, CancellationToken ct)
        => Task.FromResult(grants.TryGetValue(role, out var keys) && keys.Contains(key));

    public Task<IReadOnlySet<string>> GetForRoleAsync(string role, CancellationToken ct) => throw new NotSupportedException();
    public Task<bool> HasAsync(Guid userId, string key, CancellationToken ct) => throw new NotSupportedException();
    public Task<bool> IsAdminAsync(Guid userId, CancellationToken ct) => throw new NotSupportedException();
    public Task EnsureAsync(Guid userId, string key, CancellationToken ct) => throw new NotSupportedException();
    public Task EnsureCanActOnAccountAsync(Guid actorId, Guid targetUserId, CancellationToken ct) => throw new NotSupportedException();
    public Task<IReadOnlyList<PermissionModuleDto>> GetCatalogAsync(CancellationToken ct) => throw new NotSupportedException();
    public Task<RolePermissionsDto> GetRolePermissionsAsync(string role, CancellationToken ct) => throw new NotSupportedException();
    public Task<RolePermissionsDto> SetRolePermissionsAsync(string role, IReadOnlyList<string> keys, Guid actorId, CancellationToken ct)
        => throw new NotSupportedException();
    public Task<RolePermissionsDto> ResetRolePermissionsAsync(string role, Guid actorId, CancellationToken ct) => throw new NotSupportedException();
}
