using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Posts.Dtos;
using Teammy.Application.Posts.Services;

namespace Teammy.Api.Controllers;

[Route("api/recruitment-posts")]
public sealed class RecruitmentPostsController(IRecruitmentPostService service) : BaseApiController
{
    [HttpPost]
    [Authorize]
    public async Task<ActionResult<ResponseData<CreatedDto>>> CreateRecruitmentPost([FromBody] CreateRecruitmentPostRequest req, CancellationToken ct)
        => Success(new CreatedDto(await service.CreateAsync(CurrentUserId, req, ct)));

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<IReadOnlyList<RecruitmentPostViewDto<RecruitmentPostGroupDto>>>>> List([FromQuery] string? skills, [FromQuery] Guid? majorId, [FromQuery] string? status, CancellationToken ct)
        => Success(await service.ListAsync(skills, majorId, status, CurrentUserIdOrNull, ct));

    [HttpGet("group/{groupId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<RecruitmentPostViewDto<RecruitmentPostGroupDto>>>>> ListForGroup([FromRoute] Guid groupId, CancellationToken ct)
        => Success(await service.ListByGroupAsync(groupId, CurrentUserId, ct));

    [HttpGet("my-applications")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<RecruitmentPostViewDto<AppliedPostGroupDto>>>>> MyApplications(CancellationToken ct)
        => Success(await service.ListAppliedByUserAsync(CurrentUserId, ct));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<RecruitmentPostViewDto<RecruitmentPostGroupDto>>>> GetById([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.GetAsync(id, CurrentUserIdOrNull, ct));

    [HttpPut("{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UpdateRecruitmentPost([FromRoute] Guid id, [FromBody] UpdateRecruitmentPostRequest req, CancellationToken ct)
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

    // Đơn ứng tuyển
    [HttpPost("{id:guid}/applications")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Apply([FromRoute] Guid id, [FromBody] CreateApplicationRequest req, CancellationToken ct)
    {
        await service.ApplyAsync(id, CurrentUserId, req?.Message, ct);
        return Success();
    }

    [HttpGet("{id:guid}/applications")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ApplicationDto>>>> ListApplications([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.ListApplicationsAsync(id, CurrentUserId, ct));

    [HttpPost("{id:guid}/applications/{appId:guid}/accept")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Accept([FromRoute] Guid id, [FromRoute] Guid appId, CancellationToken ct)
    {
        await service.AcceptAsync(id, appId, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/applications/{appId:guid}/reject")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Reject([FromRoute] Guid id, [FromRoute] Guid appId, CancellationToken ct)
    {
        await service.RejectAsync(id, appId, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/applications/{appId:guid}/withdraw")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Withdraw([FromRoute] Guid id, [FromRoute] Guid appId, CancellationToken ct)
    {
        await service.WithdrawAsync(id, appId, CurrentUserId, ct);
        return Success();
    }
}
