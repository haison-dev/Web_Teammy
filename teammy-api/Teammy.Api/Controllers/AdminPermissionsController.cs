using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Authorization.Dtos;
using Teammy.Application.Authorization.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

[Route("api/admin")]
[HasPermission(Permissions.Roles.ManagePermissions)]
public sealed class AdminPermissionsController(IPermissionService service) : BaseApiController
{
    [HttpGet("permissions")]
    public async Task<ActionResult<ResponseData<IReadOnlyList<PermissionModuleDto>>>> Catalog(CancellationToken ct)
        => Success(await service.GetCatalogAsync(ct));

    [HttpGet("roles/{role}/permissions")]
    public async Task<ActionResult<ResponseData<RolePermissionsDto>>> Get(string role, CancellationToken ct)
        => Success(await service.GetRolePermissionsAsync(role, ct));

    [HttpPut("roles/{role}/permissions")]
    public async Task<ActionResult<ResponseData<RolePermissionsDto>>> Update(
        string role, [FromBody] UpdateRolePermissionsRequest request, CancellationToken ct)
        => Success(await service.SetRolePermissionsAsync(role, request.Permissions ?? [], CurrentUserId, ct));

    [HttpPost("roles/{role}/permissions/reset")]
    public async Task<ActionResult<ResponseData<RolePermissionsDto>>> Reset(string role, CancellationToken ct)
        => Success(await service.ResetRolePermissionsAsync(role, CurrentUserId, ct));
}
