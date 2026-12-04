using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;

namespace Teammy.Api.Controllers;

[Authorize]
[Route("api/activity-inbox")]
public sealed class ActivityInboxController(IActivityInboxService service) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ResponseData<ActivityInboxPage>>> List(CancellationToken ct)
        => Success(await service.ListAsync(CurrentUserId, ct));

    [HttpPost("read")]
    public async Task<ActionResult<ResponseData<object>>> MarkRead(MarkActivityReadRequest request, CancellationToken ct)
    {
        await service.MarkReadAsync(CurrentUserId, request, ct);
        return Success();
    }
}
