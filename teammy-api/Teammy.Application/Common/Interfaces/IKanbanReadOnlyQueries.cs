using Teammy.Application.Kanban.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IKanbanReadOnlyQueries
{
    Task<BoardVm?> GetBoardAsync(Guid groupId, string? status, int? page, int? pageSize, CancellationToken ct);
    Task<IReadOnlyList<CommentVm>> GetCommentsAsync(Guid taskId, CancellationToken ct);
}
