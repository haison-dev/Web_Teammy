using Teammy.Application.Authorization.Dtos;

namespace Teammy.Application.Authorization.Services;

public interface IPermissionService
{
    /// <summary>Quyền hiệu lực của vai trò: quyền đã lưu cộng các quyền khóa của admin.</summary>
    Task<IReadOnlySet<string>> GetForRoleAsync(string role, CancellationToken ct);

    Task<bool> HasRoleAsync(string role, string key, CancellationToken ct);

    Task<bool> HasAsync(Guid userId, string key, CancellationToken ct);

    Task<bool> IsAdminAsync(Guid userId, CancellationToken ct);

    /// <summary>Ném <c>ForbiddenException</c> nếu người dùng không có quyền.</summary>
    Task EnsureAsync(Guid userId, string key, CancellationToken ct);

    /// <summary>
    /// Admin tác động được mọi tài khoản. Vai trò khác được giao quyền về tài khoản chỉ tác động được lên sinh viên.
    /// </summary>
    Task EnsureCanActOnAccountAsync(Guid actorId, Guid targetUserId, CancellationToken ct);

    Task<IReadOnlyList<PermissionModuleDto>> GetCatalogAsync(CancellationToken ct);

    Task<RolePermissionsDto> GetRolePermissionsAsync(string role, CancellationToken ct);

    Task<RolePermissionsDto> SetRolePermissionsAsync(string role, IReadOnlyList<string> keys, Guid actorId, CancellationToken ct);

    Task<RolePermissionsDto> ResetRolePermissionsAsync(string role, Guid actorId, CancellationToken ct);
}
