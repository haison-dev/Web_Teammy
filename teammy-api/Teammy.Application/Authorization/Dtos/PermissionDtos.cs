namespace Teammy.Application.Authorization.Dtos;

public sealed record PermissionDto(
    string Key,
    string Name,
    string Description,
    bool LockedForAdmin,
    bool AdminOnly);

public sealed record PermissionModuleDto(string Module, IReadOnlyList<PermissionDto> Permissions);

public sealed record RolePermissionsDto(string Role, IReadOnlyList<string> Permissions);

public sealed record UpdateRolePermissionsRequest(IReadOnlyList<string>? Permissions);
