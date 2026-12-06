using Microsoft.EntityFrameworkCore;
using Teammy.Application.Kanban.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class KanbanReadOnlyQueries(AppDbContext db) : IKanbanReadOnlyQueries
{
    // "To Do", "to_do" và "todo" quy về cùng một khóa.
    private static string NormalizeStatus(string value)
        => new([.. value.ToLowerInvariant().Where(char.IsLetterOrDigit)]);

public async Task<BoardVm?> GetBoardAsync(Guid groupId, BoardTaskFilter? filter, CancellationToken ct)
{
    var board = await db.Boards.AsNoTracking()
        .FirstOrDefaultAsync(b => b.GroupId == groupId, ct);

    if (board is null) return null;

    var cols = await db.Columns.AsNoTracking()
        .Where(c => c.BoardId == board.BoardId)
        .OrderBy(c => c.Position)
        .Select(c => new { c.ColumnId, c.ColumnName, c.Position, c.IsDone, c.DueDate })
        .ToListAsync(ct);

    var colIds = cols.Select(c => c.ColumnId).ToArray();

    var taskQuery = db.Tasks.AsNoTracking()
        .Where(t => t.GroupId == groupId && Enumerable.Contains<Guid>(colIds, t.ColumnId));

    if (!string.IsNullOrWhiteSpace(filter?.Status))
    {
        // Trạng thái hiển thị trên giao diện là tên cột, nên lọc theo cột ("to_do", "todo" và "To Do" cùng một cột).
        // Không lọc theo tasks.status vì trường này là chữ tự do, có thể trống hoặc lệch với cột.
        var wanted = NormalizeStatus(filter.Status);
        var matchingColumnIds = cols.Where(c => NormalizeStatus(c.ColumnName) == wanted).Select(c => c.ColumnId).ToArray();
        taskQuery = taskQuery.Where(t => Enumerable.Contains<Guid>(matchingColumnIds, t.ColumnId));
    }

    if (!string.IsNullOrWhiteSpace(filter?.Search))
    {
        var search = filter.Search.Trim().ToLowerInvariant();
        taskQuery = taskQuery.Where(t => t.Title.ToLower().Contains(search)
            || (t.Description != null && t.Description.ToLower().Contains(search)));
    }

    if (!string.IsNullOrWhiteSpace(filter?.Priority))
    {
        var priority = filter.Priority.Trim().ToLowerInvariant();
        taskQuery = taskQuery.Where(t => t.Priority != null && t.Priority.ToLower() == priority);
    }

    taskQuery = taskQuery
        .OrderBy(t => t.ColumnId)
        .ThenBy(t => t.SortOrder)
        .ThenBy(t => t.CreatedAt)
        .ThenBy(t => t.TaskId);

    int? total = null;
    if (filter is not null && (filter.Page.HasValue || filter.PageSize.HasValue))
    {
        total = await taskQuery.CountAsync(ct);
        var normalizedPage = Math.Max(filter.Page ?? 1, 1);
        var normalizedSize = Math.Clamp(filter.PageSize ?? 50, 1, 200);
        var offset = (long)(normalizedPage - 1) * normalizedSize;
        taskQuery = offset >= total.Value ? taskQuery.Take(0) : taskQuery.Skip((int)offset).Take(normalizedSize);
    }

    var tasks = await taskQuery
        .Select(t => new
        {
            t.TaskId,
            t.ColumnId,
            t.Title,
            t.Description,
            t.Priority,
            t.Status,
            t.DueDate,
            t.BacklogItemId,
            t.SortOrder,
            CommentCount = t.Comments.Count()
        })
        .ToListAsync(ct);

    var taskIds = tasks.Select(t => t.TaskId).ToArray();

    var assigneeRows = await db.TaskAssignments.AsNoTracking()
        .Where(a => taskIds.Contains(a.TaskId))
        .Select(a => new
        {
            a.TaskId,
            a.UserId,
            a.User.DisplayName,
            a.User.AvatarUrl
        })
        .ToListAsync(ct);

    var mapAss = assigneeRows
        .GroupBy(x => x.TaskId)
        .ToDictionary(
            g => g.Key,
            g => (IReadOnlyList<AssigneeVm>)g
                .Select(x => new AssigneeVm(
                    x.UserId,
                    x.DisplayName,
                    x.AvatarUrl
                ))
                .ToList()
        );

    var colVms = cols.Select(c => new ColumnVm(
        c.ColumnId,
        c.ColumnName,
        c.Position,
        c.IsDone,
        c.DueDate,
        tasks.Where(t => t.ColumnId == c.ColumnId)
             .Select(t => new TaskVm(
                 t.TaskId,
                 t.ColumnId,
                 t.Title,
                 t.Description,
                 t.Priority,
                 t.Status,
                 t.DueDate,
                 t.BacklogItemId,
                 t.SortOrder,
                 mapAss.TryGetValue(t.TaskId, out var u)
                     ? u
                     : Array.Empty<AssigneeVm>(),
                 t.CommentCount
             ))
             .ToList()
    )).ToList();

    return new BoardVm(board.BoardId, groupId, board.BoardName, colVms, total ?? tasks.Count);
}


public async Task<IReadOnlyList<CommentVm>> GetCommentsAsync(Guid taskId, CancellationToken ct)
{
    var list = await (
        from c in db.Comments.AsNoTracking()
        join u in db.Users.AsNoTracking() on c.UserId equals u.UserId
        where c.TaskId == taskId
        orderby c.CreatedAt
        select new CommentVm(
            c.CommentId,
            c.TaskId,
            c.UserId,
            c.Content,
            c.CreatedAt,
            u.DisplayName,
            u.Email,
            u.AvatarUrl
        )
    ).ToListAsync(ct);
    return list;
}

public Task<Guid?> GetColumnGroupIdAsync(Guid columnId, CancellationToken ct)
    => db.Columns.AsNoTracking()
        .Where(c => c.ColumnId == columnId)
        .Select(c => (Guid?)c.Board.GroupId)
        .FirstOrDefaultAsync(ct);

public Task<string?> GetColumnNameAsync(Guid columnId, CancellationToken ct)
    => db.Columns.AsNoTracking().Where(c => c.ColumnId == columnId).Select(c => c.ColumnName).FirstOrDefaultAsync(ct);

public Task<KanbanTaskRef?> GetTaskRefAsync(Guid taskId, CancellationToken ct)
    => db.Tasks.AsNoTracking()
        .Where(t => t.TaskId == taskId)
        .Select(t => new KanbanTaskRef(t.GroupId, t.BacklogItemId, t.Title, t.ColumnId, t.TaskAssignments.Select(a => a.UserId).ToList()))
        .FirstOrDefaultAsync(ct);

public Task<KanbanCommentRef?> GetCommentRefAsync(Guid commentId, CancellationToken ct)
    => db.Comments.AsNoTracking()
        .Where(c => c.CommentId == commentId)
        .Select(c => new KanbanCommentRef(c.Task.GroupId, c.UserId))
        .FirstOrDefaultAsync(ct);

public Task<KanbanBacklogRef?> GetBacklogRefAsync(Guid backlogItemId, Guid groupId, Guid? ignoreTaskId, CancellationToken ct)
    => db.BacklogItems.AsNoTracking()
        .Where(b => b.BacklogItemId == backlogItemId && b.GroupId == groupId)
        .Select(b => new KanbanBacklogRef(
            b.Status,
            b.Tasks.Any(t => !ignoreTaskId.HasValue || t.TaskId != ignoreTaskId.Value)))
        .FirstOrDefaultAsync(ct);
}
