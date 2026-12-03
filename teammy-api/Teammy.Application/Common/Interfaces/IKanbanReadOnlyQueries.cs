using Teammy.Application.Kanban.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IKanbanReadOnlyQueries
{
    Task<BoardVm?> GetBoardAsync(Guid groupId, string? status, int? page, int? pageSize, CancellationToken ct);
    Task<IReadOnlyList<CommentVm>> GetCommentsAsync(Guid taskId, CancellationToken ct);
    Task<Guid?> GetColumnGroupIdAsync(Guid columnId, CancellationToken ct);
    Task<string?> GetColumnNameAsync(Guid columnId, CancellationToken ct);
    Task<KanbanTaskRef?> GetTaskRefAsync(Guid taskId, CancellationToken ct);
    Task<KanbanCommentRef?> GetCommentRefAsync(Guid commentId, CancellationToken ct);
    Task<KanbanBacklogRef?> GetBacklogRefAsync(Guid backlogItemId, Guid groupId, Guid? ignoreTaskId, CancellationToken ct);
}
