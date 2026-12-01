using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;

namespace Teammy.Api.Controllers;

[Route("api/admin/activity-logs")]
[Authorize(Roles = "admin")]
public sealed class ActivityLogsController(IActivityLogService service) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ActivityLogDto>>>> Get([FromQuery] ActivityLogListRequest request, CancellationToken ct)
        => Success(await service.GetRecentAsync(request, ct));
}
