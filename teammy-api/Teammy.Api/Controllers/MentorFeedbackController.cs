using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Feedback.Dtos;
using Teammy.Application.Feedback.Services;

namespace Teammy.Api.Controllers;

[Route("api/groups/{groupId:guid}/feedback")]
public sealed class MentorFeedbackController(IMentorFeedbackService service) : BaseApiController
{
    [HttpPost]
    [Authorize]
    public async Task<ActionResult<ResponseData<CreatedFeedbackDto>>> Submit([FromRoute] Guid groupId, [FromBody] SubmitGroupFeedbackRequest req, CancellationToken ct)
        => Success(new CreatedFeedbackDto(await service.SubmitAsync(groupId, CurrentUserId, req, ct)));

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<GroupFeedbackPageDto>>> List([FromRoute] Guid groupId, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
        => Success(await service.ListAsync(groupId, CurrentUserId, status, page, pageSize, ct));

    [HttpPost("{feedbackId:guid}/status")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UpdateStatus([FromRoute] Guid groupId, [FromRoute] Guid feedbackId, [FromBody] UpdateGroupFeedbackStatusRequest req, CancellationToken ct)
    {
        await service.UpdateStatusAsync(groupId, feedbackId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpPut("{feedbackId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Update([FromRoute] Guid groupId, [FromRoute] Guid feedbackId, [FromBody] UpdateGroupFeedbackRequest req, CancellationToken ct)
    {
        await service.UpdateAsync(groupId, feedbackId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("{feedbackId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Delete([FromRoute] Guid groupId, [FromRoute] Guid feedbackId, CancellationToken ct)
    {
        await service.DeleteAsync(groupId, feedbackId, CurrentUserId, ct);
        return Success();
    }
}
