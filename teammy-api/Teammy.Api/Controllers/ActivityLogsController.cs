using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Activity.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Activity.Services;

namespace Teammy.Api.Controllers;

[Route("api/admin/activity-logs")]
[HasPermission(Permissions.System.AuditLogs)]
public sealed class ActivityLogsController(IActivityLogService service) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ActivityLogDto>>>> Get([FromQuery] ActivityLogListRequest request, CancellationToken ct)
        => Success(await service.GetRecentAsync(request, ct));
}
