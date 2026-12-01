using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Posts.Dtos;
using Teammy.Application.Posts.Services;

namespace Teammy.Api.Controllers;

[Route("api/profile-posts")]
public sealed class ProfilePostsController(IProfilePostService service) : BaseApiController
{
    [HttpPost]
    [Authorize]
    public async Task<ActionResult<ResponseData<CreatedDto>>> Create([FromBody] CreateProfilePostRequest req, CancellationToken ct)
        => Success(new CreatedDto(await service.CreateAsync(CurrentUserId, req, ct)));

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ProfilePostViewDto>>>> List([FromQuery] string? skills, [FromQuery] Guid? majorId, [FromQuery] string? status, CancellationToken ct)
        => Success(await service.ListAsync(skills, majorId, status, CurrentUserIdOrNull, ct));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<ProfilePostViewDto>>> GetById([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.GetAsync(id, CurrentUserIdOrNull, ct));

    [HttpPut("{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Update([FromRoute] Guid id, [FromBody] UpdateProfilePostRequest req, CancellationToken ct)
    {
        await service.UpdateAsync(id, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Delete([FromRoute] Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, CurrentUserId, ct);
        return Success();
    }

    // Lời mời
    [HttpPost("{id:guid}/invites")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Invite([FromRoute] Guid id, CancellationToken ct)
    {
        await service.InviteAsync(id, CurrentUserId, ct);
        return Success();
    }

    [HttpGet("my/invitations")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ProfilePostInvitationDto>>>> MyInvitations([FromQuery] string? status, CancellationToken ct)
        => Success(await service.ListInvitationsAsync(CurrentUserId, status, ct));

    [HttpPost("{postId:guid}/invitations/{candidateId:guid}/accept")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> AcceptInvitation([FromRoute] Guid postId, [FromRoute] Guid candidateId, CancellationToken ct)
    {
        await service.AcceptInvitationAsync(postId, candidateId, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{postId:guid}/invitations/{candidateId:guid}/reject")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> RejectInvitation([FromRoute] Guid postId, [FromRoute] Guid candidateId, CancellationToken ct)
    {
        await service.RejectInvitationAsync(postId, candidateId, CurrentUserId, ct);
        return Success();
    }
}
