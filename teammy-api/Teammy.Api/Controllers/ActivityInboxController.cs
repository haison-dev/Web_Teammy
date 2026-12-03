using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Api.Controllers;

[Authorize]
[Route("api/activity-inbox")]
public sealed class ActivityInboxController(IActivityInbox inbox) : BaseApiController
{
    public sealed record MarkReadRequest(IReadOnlyCollection<Guid>? ActivityIds);

    [HttpGet]
    public async Task<ActionResult<ResponseData<ActivityInboxPage>>> List(CancellationToken ct)
        => Success(await inbox.ListAsync(CurrentUserId, ct));

    [HttpPost("read")]
    public async Task<ActionResult<ResponseData<object>>> MarkRead(MarkReadRequest request, CancellationToken ct)
    {
        if (request.ActivityIds is not { Count: <= 50 } ids)
            throw new BadRequestException("Chỉ có thể đánh dấu tối đa 50 thông báo mỗi lần.");
        await inbox.MarkReadAsync(CurrentUserId, ids, ct);
        return Success();
    }
}
