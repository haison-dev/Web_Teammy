namespace Teammy.Application.Kanban.Dtos;

public sealed record BoardVm(
    Guid BoardId, Guid GroupId, string BoardName, IReadOnlyList<ColumnVm> Columns, int TotalTasks
);

public sealed record BoardTaskFilter(string? Status, string? Search, string? Priority, int? Page, int? PageSize);

public sealed record ColumnVm(
    Guid ColumnId, string ColumnName, int Position, bool IsDone, DateTime? DueDate,
    IReadOnlyList<TaskVm> Tasks
);

public sealed record TaskVm(
    Guid TaskId,
    Guid ColumnId,
    string Title,
    string? Description,
    string? Priority,
    string? Status,
    DateTime? DueDate,
    Guid? BacklogItemId,
    decimal SortOrder,
    IReadOnlyList<AssigneeVm> Assignees,
    // Số bình luận, để thẻ trên bảng hiện số lượng mà không phải tải bình luận của từng task.
    int CommentCount
);

public sealed record AssigneeVm(
    Guid UserId,
    string DisplayName,
    string? AvatarUrl
);

public sealed record CreateColumnRequest(string ColumnName, int? Position);
public sealed record UpdateColumnRequest(string ColumnName, int Position, bool IsDone, DateTime? DueDate);

public sealed record CreateTaskRequest(Guid ColumnId, string Title, string? Description, string? Priority, string? Status, DateTime? DueDate, Guid? BacklogItemId, IReadOnlyList<Guid>? AssigneeIds);
public sealed record UpdateTaskRequest(Guid? ColumnId, string Title, string? Description, string? Priority, string? Status, DateTime? DueDate, Guid? BacklogItemId, IReadOnlyList<Guid>? AssigneeIds);

public sealed record ReplaceAssigneesRequest(IReadOnlyList<Guid> UserIds);

public sealed record CreateCommentRequest(string Content);
public sealed record UpdateCommentRequest(string Content);
public sealed record CommentVm(
    Guid CommentId,
    Guid TaskId,
    Guid UserId,
    string Content,
    DateTime CreatedAt,
    string? DisplayName,
    string? Email,
    string? AvatarUrl
);

public sealed record MoveTaskRequest(Guid ColumnId, Guid? PrevTaskId, Guid? NextTaskId);
public sealed record MoveTaskResponse(Guid TaskId, Guid ColumnId, decimal SortOrder);


// Thông tin tối thiểu để kiểm tra quyền và quan hệ với nhóm.
public sealed record KanbanTaskRef(Guid GroupId, Guid? BacklogItemId, string Title, Guid ColumnId, IReadOnlyList<Guid> AssigneeIds);
public sealed record KanbanCommentRef(Guid GroupId, Guid AuthorId);
public sealed record KanbanBacklogRef(string Status, bool LinkedToOtherTask);
