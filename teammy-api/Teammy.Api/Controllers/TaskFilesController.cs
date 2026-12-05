using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Kanban.Dtos;
using Teammy.Application.Kanban.Services;

namespace Teammy.Api.Controllers;

[Route("api/groups/{groupId:guid}/board")]
[Authorize]
public sealed class TaskFilesController(ITaskFileService service) : BaseApiController
{
    [HttpGet("files")]
    public async Task<ActionResult<ResponseData<IReadOnlyList<TaskFileVm>>>> ListGroupFiles(Guid groupId, CancellationToken ct)
        => Success(await service.ListGroupFilesAsync(groupId, CurrentUserId, ct));

    [HttpGet("tasks/{taskId:guid}/files")]
    public async Task<ActionResult<ResponseData<IReadOnlyList<TaskFileVm>>>> ListTaskFiles(Guid groupId, Guid taskId, CancellationToken ct)
        => Success(await service.ListTaskFilesAsync(groupId, taskId, CurrentUserId, ct));

    [HttpPost("files/upload")]
    [RequestSizeLimit(TaskFileService.MaxFileSize + 1_000_000)]
    public async Task<ActionResult<ResponseData<Guid>>> Upload(Guid groupId, IFormFile file, [FromForm] Guid taskId, CancellationToken ct)
    {
        await using var content = OpenUpload(file);
        return Success(await service.UploadAsync(groupId, CurrentUserId,
            new TaskFileUpload(taskId, file.FileName, file.ContentType, file.Length, content), ct));
    }

    [HttpGet("files/{fileId:guid}/download")]
    public async Task<IActionResult> Download(Guid groupId, Guid fileId, CancellationToken ct)
    {
        var file = await service.OpenAsync(groupId, fileId, CurrentUserId, ct);
        return File(file.Content, file.ContentType, file.FileName);
    }

    [HttpDelete("files/{fileId:guid}")]
    public async Task<ActionResult<ResponseData<object>>> Delete(Guid groupId, Guid fileId, CancellationToken ct)
    {
        await service.DeleteAsync(groupId, fileId, CurrentUserId, ct);
        return Success();
    }
}
