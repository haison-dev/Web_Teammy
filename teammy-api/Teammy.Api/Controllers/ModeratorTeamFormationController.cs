using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Matching.Dtos;
using Teammy.Application.Matching.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

[Route("api/moderator/groups/formation")]
public sealed class ModeratorTeamFormationController(ITeamFormationService service) : BaseApiController
{
    [HttpGet]
    [HasPermission(Permissions.Groups.Monitor, Permissions.Business.View)]
    public async Task<ActionResult<ResponseData<TeamFormationPreviewDto>>> Preview([FromQuery] Guid semesterId, CancellationToken ct)
        => Success(await service.PreviewAsync(semesterId, ct));

    [HttpPost]
    [HasPermission(Permissions.Groups.Intervene)]
    public async Task<ActionResult<ResponseData<ConfirmTeamFormationResultDto>>> Confirm([FromBody] ConfirmTeamFormationRequest request, CancellationToken ct)
        => Success(await service.ConfirmAsync(CurrentUserId, request, ct));
}
