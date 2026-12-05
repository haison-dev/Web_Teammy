using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Positions.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Positions.Services;
using Teammy.Application.Users.Dtos;
using Teammy.Application.Users.Services;

namespace Teammy.Api.Controllers;

[Route("api/users")]
public sealed class UsersController(
    IUserProfileService profiles,
    IAdminUserService admin,
    IPositionService positions) : BaseApiController
{
    // Hồ sơ cá nhân
    [HttpGet("me/profile")]
    [Authorize]
    public async Task<ActionResult<ResponseData<UserProfileDto>>> GetProfile(CancellationToken ct)
        => Success(await profiles.GetProfileAsync(CurrentUserId, ct));

    [HttpGet("{userId:guid}/profile")]
    [Authorize]
    public async Task<ActionResult<ResponseData<UserProfileDto>>> GetProfileById(Guid userId, CancellationToken ct)
        => Success(await profiles.GetProfileAsync(userId, ct));

    [HttpPut("me/staff-profile")]
    [Authorize(Roles = "mentor,moderator,admin")]
    public async Task<ActionResult<ResponseData<UserProfileDto>>> UpdateStaffProfile([FromBody] UpdateStaffProfileRequest request, CancellationToken ct)
        => Success(await profiles.UpdateStaffProfileAsync(CurrentUserId, request, ct));

    [HttpPut("me/profile")]
    [Authorize]
    public async Task<ActionResult<ResponseData<UserProfileDto>>> UpdateProfile([FromBody] UpdateUserProfileRequest request, CancellationToken ct)
        => Success(await profiles.UpdateProfileAsync(CurrentUserId, request, ct));

    [HttpGet("positions")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<PositionDto>>>> ListPositionsByMajor([FromQuery] Guid majorId, CancellationToken ct)
        => Success(await positions.ListByMajorAsync(majorId, ct));

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<UserSearchDto>>>> Search(
        [FromQuery] string? email,
        [FromQuery] Guid? groupId,
        [FromQuery] Guid? semesterId,
        [FromQuery] Guid? majorId,
        [FromQuery] int? limit,
        [FromQuery] bool onlyFree,
        CancellationToken ct)
        => Success(await profiles.SearchInvitableAsync(
            CurrentUserId, email, groupId, semesterId, majorId, limit, onlyFree, ct));

    // Quản trị
    [HttpGet("admin")]
    [HasPermission(Permissions.Users.View)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<AdminUserListItemDto>>>> GetAll(CancellationToken ct)
        => Success(await admin.ListAsync(ct));

    [HttpGet("admin/{userId:guid}")]
    [HasPermission(Permissions.Users.View)]
    public async Task<ActionResult<ResponseData<AdminUserDetailDto>>> GetById(Guid userId, CancellationToken ct)
        => Success(await admin.GetAsync(userId, ct));

    [HttpPost("admin")]
    [HasPermission(Permissions.Users.Manage)]
    public async Task<ActionResult<ResponseData<AdminUserDetailDto>>> Create([FromBody] AdminCreateUserRequest request, CancellationToken ct)
    {
        var result = await admin.CreateAsync(request, CurrentUserId, ct);
        Response.Headers.CacheControl = "no-store";
        return Success(result.User, result.Password);
    }

    [HttpPut("admin/{userId:guid}")]
    [HasPermission(Permissions.Users.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Update(Guid userId, [FromBody] AdminUpdateUserRequest request, CancellationToken ct)
    {
        await admin.UpdateAsync(userId, request, CurrentUserId, ct);
        return Success();
    }

    [HttpDelete("admin/{userId:guid}")]
    [HasPermission(Permissions.Users.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Delete(Guid userId, CancellationToken ct)
    {
        await admin.DeleteAsync(userId, CurrentUserId, ct);
        return Success();
    }

    [HttpGet("admin/roles")]
    [HasPermission(Permissions.Users.View)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<string>>>> GetRoles(CancellationToken ct)
        => Success(await admin.ListRolesAsync(ct));

    [HttpGet("admin/major-stats")]
    [HasPermission(Permissions.Reports.Export, Permissions.Business.View)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<AdminMajorStatsDto>>>> GetMajorStats([FromQuery] Guid? semesterId, CancellationToken ct)
        => Success(await admin.GetMajorStatsAsync(semesterId, ct));
}
