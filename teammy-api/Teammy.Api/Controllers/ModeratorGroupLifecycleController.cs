using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Groups.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

[Route("api/moderator/groups/{groupId:guid}")]
[HasPermission(Permissions.Groups.LifecycleOverride)]
public sealed class ModeratorGroupLifecycleController(IGroupLifecycleService service) : BaseApiController
{
    public sealed record LifecycleOverrideRequest(string? Reason);

    [HttpPost("activate")]
    public async Task<ActionResult<ResponseData<object>>> Activate(Guid groupId, LifecycleOverrideRequest request, CancellationToken ct)
    {
        await service.ActivateByModeratorAsync(groupId, CurrentUserId, request.Reason, ct);
        return Success();
    }

    [HttpPost("close")]
    public async Task<ActionResult<ResponseData<object>>> Close(Guid groupId, LifecycleOverrideRequest request, CancellationToken ct)
    {
        await service.CloseByModeratorAsync(groupId, CurrentUserId, request.Reason, ct);
        return Success();
    }
}
