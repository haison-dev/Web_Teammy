using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Invitations.Dtos;
using Teammy.Application.Invitations.Services;

namespace Teammy.Api.Controllers;

[Route("api/invitations")]
public sealed class InvitationsController(IInvitationService service) : BaseApiController
{
    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<InvitationListItemDto>>>> List(
        [FromQuery] string? status,
        [FromQuery] Guid? semesterId,
        [FromQuery] Guid? majorId,
        CancellationToken ct)
        => Success(await service.ListMyInvitationsAsync(CurrentUserId, status, semesterId, majorId, ct));

    [HttpPost("{id:guid}/accept")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Accept([FromRoute] Guid id, CancellationToken ct)
    {
        await service.AcceptAsync(id, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/decline")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Decline([FromRoute] Guid id, CancellationToken ct)
    {
        await service.DeclineAsync(id, CurrentUserId, ct);
        return Success();
    }
}
