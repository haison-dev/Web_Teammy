using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Groups.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Groups.Services;

namespace Teammy.Api.Controllers;

[Route("api/moderator/groups")]
[HasPermission(Permissions.Groups.Monitor, Permissions.Business.View)]
public sealed class ModeratorGroupsController(IGroupMonitoringService service) : BaseApiController
{
    [HttpGet("overview")]
    public async Task<ActionResult<ResponseData<GroupMonitoringOverviewDto>>> Overview([FromQuery] Guid? semesterId, CancellationToken ct)
        => Success(await service.GetOverviewAsync(semesterId, ct));

    [HttpGet("unassigned-students")]
    public async Task<ActionResult<ResponseData<UnassignedStudentsPageDto>>> UnassignedStudents(
        [FromQuery] Guid? semesterId, [FromQuery] int page = 1, CancellationToken ct = default)
        => Success(await service.ListUnassignedStudentsAsync(semesterId, page, ct));
}
