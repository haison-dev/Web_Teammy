using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Dashboard.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Dashboard.Services;

namespace Teammy.Api.Controllers;

[Route("api/dashboard")]
[Authorize]
public sealed class DashboardController(IDashboardService service) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ResponseData<DashboardStatsDto>>> Get([FromQuery] Guid? semesterId, CancellationToken ct)
        => Success(await service.GetStatsAsync(semesterId, ct));

    [HttpGet("moderator")]
    [HasPermission(Permissions.Dashboard.Academic)]
    public async Task<ActionResult<ResponseData<ModeratorDashboardStatsDto>>> GetModerator([FromQuery] Guid? semesterId, CancellationToken ct)
        => Success(await service.GetModeratorStatsAsync(semesterId, ct));
}
