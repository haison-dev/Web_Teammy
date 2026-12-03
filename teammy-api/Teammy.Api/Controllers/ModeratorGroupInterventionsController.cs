using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Groups.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

[Route("api/moderator/groups")]
[HasPermission(Permissions.Groups.Intervene)]
public sealed class ModeratorGroupInterventionsController(IGroupInterventionService service) : BaseApiController
{
    [HttpPost("{groupId:guid}/members")]
    public async Task<ActionResult<ResponseData<object>>> PlaceStudent(Guid groupId, [FromBody] PlaceStudentRequest request, CancellationToken ct)
    {
        await service.PlaceStudentAsync(groupId, CurrentUserId, request, ct);
        return Success();
    }

    [HttpPost("{groupId:guid}/members/{userId:guid}/transfer")]
    public async Task<ActionResult<ResponseData<object>>> Transfer(Guid groupId, Guid userId, [FromBody] TransferMemberRequest request, CancellationToken ct)
    {
        await service.TransferMemberAsync(groupId, userId, CurrentUserId, request, ct);
        return Success();
    }

    [HttpPost("{groupId:guid}/members/{userId:guid}/remove")]
    public async Task<ActionResult<ResponseData<object>>> Remove(Guid groupId, Guid userId, [FromBody] RemoveMemberRequest request, CancellationToken ct)
    {
        await service.RemoveMemberAsync(groupId, userId, CurrentUserId, request, ct);
        return Success();
    }

    [HttpPost("{groupId:guid}/leader")]
    public async Task<ActionResult<ResponseData<object>>> ChangeLeader(Guid groupId, [FromBody] ChangeLeaderRequest request, CancellationToken ct)
    {
        await service.ChangeLeaderAsync(groupId, CurrentUserId, request, ct);
        return Success();
    }

    [HttpPost("{groupId:guid}/dissolve")]
    public async Task<ActionResult<ResponseData<object>>> Dissolve(Guid groupId, [FromBody] DissolveGroupRequest request, CancellationToken ct)
    {
        await service.DissolveGroupAsync(groupId, CurrentUserId, request, ct);
        return Success();
    }

    [HttpPost("{groupId:guid}/merge")]
    public async Task<ActionResult<ResponseData<object>>> Merge(Guid groupId, [FromBody] MergeGroupsRequest request, CancellationToken ct)
    {
        await service.MergeGroupsAsync(groupId, CurrentUserId, request, ct);
        return Success();
    }
}
