using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Common.Utils;
using Teammy.Application.Deliverables.Dtos;
using Teammy.Application.Deliverables.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

/// <summary>Nộp sản phẩm theo mốc lịch đồ án: moderator đặt yêu cầu nộp, trưởng nhóm nộp bài.</summary>
[Route("api")]
public sealed class DeliverablesController(IDeliverableService service) : BaseApiController
{

    // Admin có business.view xem tổng quan ở chế độ chỉ đọc.
    [HttpGet("semesters/{semesterId:guid}/deliverables")]
    [HasPermission(Permissions.Schedule.Manage, Permissions.Business.View)]
    public async Task<ActionResult<ResponseData<DeliverableOverviewDto>>> Overview(Guid semesterId, CancellationToken ct)
        => Success(await service.GetOverviewAsync(semesterId, ct));

    [HttpPost("schedule/milestones/{milestoneId:guid}/deliverables")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<DeliverableRequirementDto>>> CreateRequirement(Guid milestoneId,
        [FromBody] DeliverableRequirementRequest req, CancellationToken ct)
        => Success(await service.CreateRequirementAsync(milestoneId, req, ct));

    [HttpPut("deliverables/{requirementId:guid}")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<DeliverableRequirementDto>>> UpdateRequirement(Guid requirementId,
        [FromBody] DeliverableRequirementRequest req, CancellationToken ct)
        => Success(await service.UpdateRequirementAsync(requirementId, req, ct));

    [HttpDelete("deliverables/{requirementId:guid}")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<object>>> DeleteRequirement(Guid requirementId, CancellationToken ct)
    {
        await service.DeleteRequirementAsync(requirementId, ct);
        return Success();
    }

    // Quyền xem theo nhóm do service kiểm tra.
    [HttpGet("groups/{groupId:guid}/deliverables")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<GroupDeliverableDto>>>> ListForGroup(Guid groupId, CancellationToken ct)
        => Success(await service.ListForGroupAsync(groupId, CurrentUserId, ct));

    // Chỉ trưởng nhóm được nộp; service kiểm tra.
    [HttpPost("groups/{groupId:guid}/deliverables/{requirementId:guid}/submissions")]
    [Authorize]
    [RequestSizeLimit(UploadRules.MaxFilesPerSubmission * UploadRules.MaxFileSize + 1_000_000)]
    public async Task<ActionResult<ResponseData<DeliverableSubmissionDto>>> Submit(Guid groupId, Guid requirementId,
        [FromForm] string? note, [FromForm] string? linkUrl, List<IFormFile>? files, CancellationToken ct)
    {
        var streams = new List<Stream>();
        try
        {
            var uploads = new List<DeliverableUploadFile>();
            foreach (var file in files ?? [])
            {
                var content = OpenUpload(file);
                streams.Add(content);
                uploads.Add(new DeliverableUploadFile(file.FileName, file.ContentType, file.Length, content));
            }
            return Success(await service.SubmitAsync(groupId, requirementId, CurrentUserId, new SubmitDeliverableInput(note, linkUrl, uploads), ct));
        }
        finally
        {
            foreach (var stream in streams) await stream.DisposeAsync();
        }
    }

    [HttpGet("groups/{groupId:guid}/deliverables/files/{fileId:guid}")]
    [Authorize]
    public async Task<IActionResult> Download(Guid groupId, Guid fileId, CancellationToken ct)
    {
        var file = await service.OpenFileAsync(groupId, fileId, CurrentUserId, ct);
        return File(file.Content, file.ContentType, file.FileName);
    }
}
