using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Common.Utils;
using Teammy.Application.MentorRequests.Dtos;
using Teammy.Application.MentorRequests.Services;

namespace Teammy.Api.Controllers;

[Route("api/groups/{groupId:guid}/requests")]
[Authorize]
public sealed class MentorRequestsController(IMentorRequestService service) : BaseApiController
{
    private const int MaxFilesPerSubmission = 5;

    [HttpGet]
    public async Task<ActionResult<ResponseData<IReadOnlyList<MentorRequestDto>>>> List(Guid groupId, CancellationToken ct)
        => Success(await service.ListAsync(groupId, CurrentUserId, ct));

    [HttpGet("{requestId:guid}")]
    public async Task<ActionResult<ResponseData<MentorRequestDetailDto>>> Get(Guid groupId, Guid requestId, CancellationToken ct)
        => Success(await service.GetAsync(groupId, requestId, CurrentUserId, ct));

    [HttpPost]
    public async Task<ActionResult<ResponseData<CreatedDto>>> Create(Guid groupId, [FromBody] CreateMentorRequestRequest req, CancellationToken ct)
        => Success(new CreatedDto(await service.CreateAsync(groupId, CurrentUserId, req, ct)));

    [HttpPost("{requestId:guid}/submissions")]
    [RequestSizeLimit(MaxFilesPerSubmission * UploadRules.MaxFileSize + 1_000_000)]
    public async Task<ActionResult<ResponseData<CreatedDto>>> Submit(Guid groupId, Guid requestId, [FromForm] string? note,
        [FromForm] string? linkUrl, List<IFormFile>? files, CancellationToken ct)
    {
        var streams = new List<Stream>();
        try
        {
            var uploads = new List<RequestUploadFile>();
            foreach (var file in files ?? [])
            {
                var content = OpenUpload(file);
                streams.Add(content);
                uploads.Add(new RequestUploadFile(file.FileName, file.ContentType, file.Length, content));
            }
            var id = await service.SubmitAsync(groupId, requestId, CurrentUserId, new SubmitWorkInput(note, linkUrl, uploads), ct);
            return Success(new CreatedDto(id));
        }
        finally
        {
            foreach (var stream in streams) await stream.DisposeAsync();
        }
    }

    [HttpPost("{requestId:guid}/submissions/{submissionId:guid}/review")]
    public async Task<ActionResult<ResponseData<object>>> Review(Guid groupId, Guid requestId, Guid submissionId,
        [FromBody] ReviewSubmissionRequest req, CancellationToken ct)
    {
        await service.ReviewAsync(groupId, requestId, submissionId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpPost("{requestId:guid}/cancel")]
    public async Task<ActionResult<ResponseData<object>>> Cancel(Guid groupId, Guid requestId, CancellationToken ct)
    {
        await service.CancelAsync(groupId, requestId, CurrentUserId, ct);
        return Success();
    }

    [HttpGet("files/{fileId:guid}/download")]
    public async Task<IActionResult> Download(Guid groupId, Guid fileId, CancellationToken ct)
    {
        var file = await service.OpenFileAsync(groupId, fileId, CurrentUserId, ct);
        return File(file.Content, file.ContentType, file.FileName);
    }
}
