using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Kanban.Dtos;
using Teammy.Application.Kanban.Services;

namespace Teammy.Api.Controllers;

[Route("api/groups/{groupId:guid}/board")]
public sealed class BoardController(IKanbanService service) : BaseApiController
{
    // Bảng công việc
    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<BoardVm>>> GetBoard(
        Guid groupId,
        [FromQuery] string? status,
        [FromQuery] string? search,
        [FromQuery] string? priority,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
        => Success(await service.GetBoardAsync(groupId, CurrentUserId, new BoardTaskFilter(status, search, priority, page, pageSize), ct));

    // Cột
    [HttpPost("columns")]
    [Authorize]
    public async Task<ActionResult<ResponseData<Guid>>> CreateColumn(Guid groupId, [FromBody] CreateColumnRequest req, CancellationToken ct)
        => Success(await service.CreateColumnAsync(groupId, CurrentUserId, req, ct));

    [HttpPut("columns/{columnId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UpdateColumn(Guid groupId, Guid columnId, [FromBody] UpdateColumnRequest req, CancellationToken ct)
    {
        await service.UpdateColumnAsync(groupId, columnId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("columns/{columnId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> DeleteColumn(Guid groupId, Guid columnId, CancellationToken ct)
    {
        await service.DeleteColumnAsync(groupId, columnId, CurrentUserId, ct);
        return Success();
    }

    // Công việc
    [HttpPost("tasks")]
    [Authorize]
    public async Task<ActionResult<ResponseData<Guid>>> CreateTask(Guid groupId, [FromBody] CreateTaskRequest req, CancellationToken ct)
        => Success(await service.CreateTaskAsync(groupId, CurrentUserId, req, ct));

    [HttpPut("tasks/{taskId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UpdateTask(Guid groupId, Guid taskId, [FromBody] UpdateTaskRequest req, CancellationToken ct)
    {
        await service.UpdateTaskAsync(groupId, taskId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("tasks/{taskId:guid}/backlog/{backlogItemId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UnlinkBacklog(Guid groupId, Guid taskId, Guid backlogItemId, CancellationToken ct)
    {
        await service.UnlinkBacklogAsync(groupId, taskId, backlogItemId, CurrentUserId, ct);
        return Success();
    }

    [HttpDelete("tasks/{taskId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> DeleteTask(Guid groupId, Guid taskId, CancellationToken ct)
    {
        await service.DeleteTaskAsync(groupId, taskId, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("tasks/{taskId:guid}/move")]
    [Authorize]
    public async Task<ActionResult<ResponseData<MoveTaskResponse>>> MoveTask(Guid groupId, Guid taskId, [FromBody] MoveTaskRequest req, CancellationToken ct)
        => Success(await service.MoveTaskAsync(groupId, taskId, CurrentUserId, req, ct));

    // Người thực hiện
    [HttpPut("tasks/{taskId:guid}/assignees")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> ReplaceAssignees(Guid groupId, Guid taskId, [FromBody] ReplaceAssigneesRequest req, CancellationToken ct)
    {
        await service.ReplaceAssigneesAsync(groupId, taskId, CurrentUserId, req, ct);
        return Success();
    }

    // Bình luận
    [HttpGet("tasks/{taskId:guid}/comments")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<CommentVm>>>> GetComments(Guid groupId, Guid taskId, CancellationToken ct)
        => Success(await service.GetCommentsAsync(groupId, taskId, CurrentUserId, ct));

    [HttpPost("tasks/{taskId:guid}/comments")]
    [Authorize]
    public async Task<ActionResult<ResponseData<Guid>>> AddComment(Guid groupId, Guid taskId, [FromBody] CreateCommentRequest req, CancellationToken ct)
        => Success(await service.AddCommentAsync(groupId, taskId, CurrentUserId, req, ct));

    [HttpPut("comments/{commentId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UpdateComment(Guid groupId, Guid commentId, [FromBody] UpdateCommentRequest req, CancellationToken ct)
    {
        await service.UpdateCommentAsync(groupId, commentId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("comments/{commentId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> DeleteComment(Guid groupId, Guid commentId, CancellationToken ct)
    {
        await service.DeleteCommentAsync(groupId, commentId, CurrentUserId, ct);
        return Success();
    }
}
