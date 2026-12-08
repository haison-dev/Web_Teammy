using Teammy.Application.Kanban.Dtos;

namespace Teammy.Application.Kanban.Services;

public interface IKanbanService
{
    Task<BoardVm> GetBoardAsync(Guid groupId, Guid currentUserId, BoardTaskFilter filter, CancellationToken ct);
    Task<Guid> CreateColumnAsync(Guid groupId, Guid currentUserId, CreateColumnRequest req, CancellationToken ct);
    Task UpdateColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, UpdateColumnRequest req, CancellationToken ct);
    Task DeleteColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, CancellationToken ct);
    Task<Guid> CreateTaskAsync(Guid groupId, Guid currentUserId, CreateTaskRequest req, CancellationToken ct);
    Task UpdateTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, UpdateTaskRequest req, CancellationToken ct);
    Task DeleteTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct);
    Task UnlinkBacklogAsync(Guid groupId, Guid taskId, Guid backlogItemId, Guid currentUserId, CancellationToken ct);
    Task<MoveTaskResponse> MoveTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, MoveTaskRequest req, CancellationToken ct);
    Task ReplaceAssigneesAsync(Guid groupId, Guid taskId, Guid currentUserId, ReplaceAssigneesRequest req, CancellationToken ct);
    Task<Guid> AddCommentAsync(Guid groupId, Guid taskId, Guid currentUserId, CreateCommentRequest req, CancellationToken ct);
    Task<IReadOnlyList<CommentVm>> GetCommentsAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct);
    Task UpdateCommentAsync(Guid groupId, Guid commentId, Guid currentUserId, UpdateCommentRequest req, CancellationToken ct);
    Task DeleteCommentAsync(Guid groupId, Guid commentId, Guid currentUserId, CancellationToken ct);
}
