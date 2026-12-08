using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Kanban.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class KanbanRepository(AppDbContext db) : IKanbanRepository
{
    private const decimal GAP = 1000m;
    private const decimal MIN_GAP = 0.000001m;

    public async Task<Guid> EnsureBoardForGroupAsync(Guid groupId, CancellationToken ct)
    {
        var b = await db.Boards.FirstOrDefaultAsync(x => x.GroupId == groupId, ct);
        if (b is null)
        {
            b = new Board { BoardId = Guid.NewGuid(), GroupId = groupId, BoardName = "Board", Status = null };
            db.Boards.Add(b);
            await db.SaveChangesAsync(ct);
        }

        // Nếu chưa có cột thì tạo 3 cột mặc định (To Do / In Progress / Done)
        var hasAnyCol = await db.Columns.AsNoTracking().AnyAsync(c => c.BoardId == b.BoardId, ct);
        if (!hasAnyCol)
        {
            var now = DateTime.UtcNow;
            db.Columns.AddRange(
                new Column { ColumnId = Guid.NewGuid(), BoardId = b.BoardId, ColumnName = "To Do", Position = 1, IsDone = false, CreatedAt = now, UpdatedAt = now },
                new Column { ColumnId = Guid.NewGuid(), BoardId = b.BoardId, ColumnName = "In Progress", Position = 2, IsDone = false, CreatedAt = now, UpdatedAt = now },
                new Column { ColumnId = Guid.NewGuid(), BoardId = b.BoardId, ColumnName = "Done", Position = 3, IsDone = true, CreatedAt = now, UpdatedAt = now }
            );
            await db.SaveChangesAsync(ct);
        }

        return b.BoardId;
    }

    // Cột
    public async Task<Guid> CreateColumnAsync(Guid boardId, string name, int? position, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);

        var count = await db.Columns.Where(c => c.BoardId == boardId).CountAsync(ct);
        var desired = Math.Clamp(position ?? (count + 1), 1, count + 1);

        // Dồn đuôi: [desired..N] -> +1
        await ShiftPositionsAsync(boardId, desired, int.MaxValue, +1, ct);

        var now = DateTime.UtcNow;
        var e = new Column
        {
            ColumnId = Guid.NewGuid(),
            BoardId = boardId,
            ColumnName = name,
            Position = desired,
            // Cột tên "Done", "Hoàn thành"... được coi là cột hoàn thành ngay, khỏi phải nhớ tích ô.
            IsDone = LooksLikeDoneColumn(name),
            CreatedAt = now,
            UpdatedAt = now
        };
        db.Columns.Add(e);
        await SaveColumnChangesAsync(ct);

        await tx.CommitAsync(ct);
        return e.ColumnId;
    }

    public async Task UpdateColumnAsync(Guid columnId, string name, int position, bool isDone, DateTime? dueDate, CancellationToken ct)
    {
        var col = await db.Columns.FirstOrDefaultAsync(c => c.ColumnId == columnId, ct)
                 ?? throw new NotFoundException("Không tìm thấy cột.");

        var boardId = col.BoardId;
        var oldPos = col.Position;

        await using var tx = await db.BeginOwnedTransactionAsync(ct);

        var count = await db.Columns.Where(c => c.BoardId == boardId).CountAsync(ct);
        var newPos = Math.Clamp(position, 1, count);

        if (newPos != oldPos)
        {
            // Đưa cột đang di chuyển ra vị trí tạm 0 trước khi dồn các cột khác,
            // nếu không cột bị dồn sẽ trùng vị trí với chính nó (vi phạm chỉ mục duy nhất, lỗi 500).
            await db.Columns.Where(c => c.ColumnId == columnId)
                .ExecuteUpdateAsync(u => u.SetProperty(c => c.Position, 0), ct);

            if (newPos < oldPos)
            {
                // Kéo lên: [newPos .. oldPos-1] +1
                await ShiftPositionsAsync(boardId, newPos, oldPos - 1, +1, ct);
            }
            else
            {
                // Kéo xuống: [oldPos+1 .. newPos] -1
                await ShiftPositionsAsync(boardId, oldPos + 1, newPos, -1, ct);
            }

            // Đặt cột về vị trí đích
            await db.Columns.Where(c => c.ColumnId == columnId)
                .ExecuteUpdateAsync(u => u.SetProperty(c => c.Position, newPos), ct);
        }

        // Cập nhật thông tin cột
        var doneChanged = col.IsDone != isDone;
        col.ColumnName = name;
        col.IsDone = isDone;
        col.DueDate = dueDate;
        col.UpdatedAt = DateTime.UtcNow;
        await SaveColumnChangesAsync(ct);

        // Đổi cột thành (hoặc thôi là) cột hoàn thành: hạng mục backlog của các công việc trong cột đổi trạng thái theo.
        if (doneChanged)
            await SyncBacklogOfColumnAsync(columnId, isDone, ct);

        await tx.CommitAsync(ct);
    }

    private static readonly string[] DoneColumnNames = ["done", "completed", "complete", "hoàn thành", "đã xong", "xong", "đã hoàn thành"];

    internal static bool LooksLikeDoneColumn(string? name)
        => DoneColumnNames.Contains((name ?? "").Trim().ToLowerInvariant());

    // Ghi lúc công việc vào cột hoàn thành (giữ mốc cũ nếu vẫn ở cột hoàn thành), xóa khi rời cột.
    private static void ApplyTaskCompletion(TaskItem task, bool columnIsDone)
    {
        if (!columnIsDone) task.CompletedAt = null;
        else task.CompletedAt ??= DateTime.UtcNow;
    }

    private async Task SyncBacklogOfColumnAsync(Guid columnId, bool columnIsDone, CancellationToken ct)
    {
        DateTime? completedAt = columnIsDone ? DateTime.UtcNow : null;
        await db.Tasks
            .Where(t => t.ColumnId == columnId && (columnIsDone ? t.CompletedAt == null : t.CompletedAt != null))
            .ExecuteUpdateAsync(u => u.SetProperty(t => t.CompletedAt, completedAt), ct);

        var backlogIds = db.Tasks.Where(t => t.ColumnId == columnId && t.BacklogItemId != null).Select(t => t.BacklogItemId);
        var status = columnIsDone ? "completed" : "in_progress";
        var now = DateTime.UtcNow;
        await db.BacklogItems
            .Where(b => backlogIds.Contains(b.BacklogItemId) && b.Status != "archived")
            .ExecuteUpdateAsync(u => u.SetProperty(b => b.Status, status).SetProperty(b => b.UpdatedAt, now), ct);
    }

    /// <summary>
    /// Dịch vị trí các cột trong [from..to] đi delta. Chỉ mục (board_id, position) là duy nhất nên không thể
    /// cộng/trừ trực tiếp (có thể trùng giữa chừng); đổi dấu trước rồi mới dịch để không bao giờ trùng.
    /// Vị trí hợp lệ luôn &gt;= 1, vị trí tạm 0 của cột đang di chuyển nằm ngoài phạm vi này.
    /// </summary>
    private async Task ShiftPositionsAsync(Guid boardId, int from, int to, int delta, CancellationToken ct)
    {
        if (from > to) return;

        await db.Columns
            .Where(c => c.BoardId == boardId && c.Position >= from && c.Position <= to)
            .ExecuteUpdateAsync(u => u.SetProperty(c => c.Position, c => -c.Position), ct);

        await db.Columns
            .Where(c => c.BoardId == boardId && c.Position >= -to && c.Position <= -from)
            .ExecuteUpdateAsync(u => u.SetProperty(c => c.Position, c => -c.Position + delta), ct);
    }

    // Tên cột là duy nhất trong bảng; báo đúng nguyên nhân thay vì "Dữ liệu này đã tồn tại.".
    private async Task SaveColumnChangesAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex) when (ex.Violates("columns_board_id_column_name_key"))
        {
            throw new ConflictException("Tên cột đã tồn tại trong bảng. Hãy chọn tên khác.", ex);
        }
    }

    public async Task DeleteColumnAsync(Guid columnId, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        var col = await db.Columns.FirstOrDefaultAsync(c => c.ColumnId == columnId, ct)
                 ?? throw new NotFoundException("Không tìm thấy cột.");
        if (await db.Tasks.AnyAsync(t => t.ColumnId == columnId, ct))
            throw new ConflictException("Cột còn công việc. Hãy chuyển hoặc xóa hết công việc trước khi xóa cột.");
        var boardId = col.BoardId;
        var pos = col.Position;

        db.Columns.Remove(col);
        await db.SaveChangesAsync(ct);

        await ShiftPositionsAsync(boardId, pos + 1, int.MaxValue, -1, ct);

        await tx.CommitAsync(ct);
    }

    // Công việc
    public async Task<Guid> CreateTaskAsync(Guid groupId, Guid columnId, string title, string? description, string? priority, string? status, DateTime? dueDate, Guid? backlogItemId, CancellationToken ct)
    {
        var column = await db.Columns.FirstOrDefaultAsync(c => c.ColumnId == columnId, ct)
            ?? throw new NotFoundException("Không tìm thấy cột.");

        var backlog = backlogItemId is Guid backlogId
            ? await db.BacklogItems.FirstOrDefaultAsync(b => b.BacklogItemId == backlogId, ct)
            : null;

        var tail = await db.Tasks.Where(t => t.ColumnId == columnId).MaxAsync(t => (decimal?)t.SortOrder, ct) ?? 0m;

        var now = DateTime.UtcNow;
        var e = new TaskItem
        {
            TaskId = Guid.NewGuid(),
            GroupId = groupId,
            ColumnId = columnId,
            BacklogItemId = backlogItemId,
            Title = title,
            Description = string.IsNullOrWhiteSpace(description) ? null : description,
            Priority = string.IsNullOrWhiteSpace(priority) ? null : priority,
            Status = string.IsNullOrWhiteSpace(status) ? null : status,
            DueDate = dueDate,
            SortOrder = tail + GAP,
            CompletedAt = column.IsDone ? now : null,
            CreatedAt = now,
            UpdatedAt = now
        };
        db.Tasks.Add(e);

        if (backlog is not null)
        {
            ApplyBacklogProgress(backlog, column.IsDone);
        }

        await db.SaveChangesAsync(ct);
        return e.TaskId;
    }

    public async Task UpdateTaskAsync(Guid taskId, Guid? newColumnId, string title, string? description, string? priority, string? status, DateTime? dueDate, Guid? backlogItemId, CancellationToken ct)
    {
        var t = await db.Tasks.Include(x => x.Column)
              .FirstOrDefaultAsync(x => x.TaskId == taskId, ct)
              ?? throw new NotFoundException("Không tìm thấy công việc.");

        var targetColumn = t.Column;
        var columnChanged = false;

        if (newColumnId is not null && newColumnId.Value != t.ColumnId)
        {
            var dest = await db.Columns.FirstOrDefaultAsync(c => c.ColumnId == newColumnId, ct)
                ?? throw new NotFoundException("Không tìm thấy cột.");

            var tail = await db.Tasks.Where(z => z.ColumnId == newColumnId).MaxAsync(z => (decimal?)z.SortOrder, ct) ?? 0m;
            t.ColumnId = newColumnId.Value;
            t.SortOrder = tail + GAP;
            targetColumn = dest;
            columnChanged = true;
        }

        t.Title = title;
        t.Description = string.IsNullOrWhiteSpace(description) ? null : description;
        t.Priority = string.IsNullOrWhiteSpace(priority) ? null : priority;
        t.Status = string.IsNullOrWhiteSpace(status) ? null : status;
        t.DueDate = dueDate;
        t.UpdatedAt = DateTime.UtcNow;
        ApplyTaskCompletion(t, targetColumn.IsDone);

        var backlogPayloadProvided = backlogItemId.HasValue;
        if (backlogPayloadProvided)
        {
            if (backlogItemId == Guid.Empty)
            {
                if (t.BacklogItemId is Guid existing)
                {
                    await ResetBacklogAsync(existing, targetColumn.IsDone, ct);
                    t.BacklogItemId = null;
                }
            }
            else if (backlogItemId != t.BacklogItemId)
            {
                var backlog = await db.BacklogItems.FirstOrDefaultAsync(b => b.BacklogItemId == backlogItemId, ct)
                    ?? throw new NotFoundException("Không tìm thấy hạng mục backlog.");
                t.BacklogItemId = backlog.BacklogItemId;
                ApplyBacklogProgress(backlog, targetColumn.IsDone);
            }
            else if (columnChanged && t.BacklogItemId is Guid linkedId)
            {
                await UpdateLinkedBacklogAsync(linkedId, targetColumn.IsDone, ct);
            }
        }
        else if (columnChanged && t.BacklogItemId is Guid existingBacklogId)
        {
            await UpdateLinkedBacklogAsync(existingBacklogId, targetColumn.IsDone, ct);
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task UnlinkBacklogAsync(Guid groupId, Guid taskId, Guid backlogItemId, CancellationToken ct)
    {
        var task = await db.Tasks.Include(t => t.Column)
            .SingleOrDefaultAsync(t => t.TaskId == taskId && t.GroupId == groupId
                && (t.BacklogItemId == null || t.BacklogItem!.GroupId == groupId), ct)
            ?? throw new NotFoundException("Không tìm thấy công việc trong nhóm.");
        if (task.BacklogItemId is null) return;
        if (task.BacklogItemId != backlogItemId)
            throw new ConflictException("Liên kết backlog của công việc đã thay đổi.");

        await ResetBacklogAsync(backlogItemId, task.Column.IsDone, ct);
        task.BacklogItemId = null;
        task.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteTaskAsync(Guid taskId, CancellationToken ct)
    {
        var t = await db.Tasks.Include(x => x.Column)
            .FirstOrDefaultAsync(x => x.TaskId == taskId, ct)
            ?? throw new NotFoundException("Không tìm thấy công việc.");

        var wasDone = t.Column?.IsDone ?? false;
        await ResetBacklogAsync(t.BacklogItemId, wasDone, ct);

        db.Tasks.Remove(t); // Bình luận và phân công được xóa dây chuyền
        await db.SaveChangesAsync(ct);
    }

    public async Task<MoveTaskResponse> MoveTaskAsync(Guid taskId, MoveTaskRequest req, CancellationToken ct)
    {
        var task = await db.Tasks.FirstOrDefaultAsync(t => t.TaskId == taskId, ct)
                 ?? throw new NotFoundException("Không tìm thấy công việc.");

        var dstCol = await db.Columns.FirstOrDefaultAsync(c => c.ColumnId == req.ColumnId, ct)
                    ?? throw new NotFoundException("Không tìm thấy cột đích.");

        decimal? prev = null, next = null;
        if (req.PrevTaskId is Guid pId)
            prev = await db.Tasks.Where(t => t.TaskId == pId && t.ColumnId == req.ColumnId).Select(t => (decimal?)t.SortOrder).FirstOrDefaultAsync(ct);
        if (req.NextTaskId is Guid nId)
            next = await db.Tasks.Where(t => t.TaskId == nId && t.ColumnId == req.ColumnId).Select(t => (decimal?)t.SortOrder).FirstOrDefaultAsync(ct);

        decimal newSort;
        if (prev is null && next is null) newSort = GAP;
        else if (prev is null) newSort = next!.Value - GAP;
        else if (next is null) newSort = prev!.Value + GAP;
        else
        {
            var gap = next.Value - prev.Value;
            newSort = gap <= MIN_GAP ? await ResequenceAndMidAsync(req.ColumnId, req.PrevTaskId!.Value, req.NextTaskId!.Value, ct)
                                     : prev.Value + gap / 2m;
            if (gap <= MIN_GAP) db.Entry(task).Property(t => t.SortOrder).IsModified = true;
        }

        task.ColumnId = req.ColumnId;
        task.SortOrder = newSort;
        task.UpdatedAt = DateTime.UtcNow;
        ApplyTaskCompletion(task, dstCol.IsDone);

        await UpdateLinkedBacklogAsync(task.BacklogItemId, dstCol.IsDone, ct);

        await db.SaveChangesAsync(ct);

        return new MoveTaskResponse(taskId, req.ColumnId, newSort);
    }

    private async Task<decimal> ResequenceAndMidAsync(Guid columnId, Guid prevId, Guid nextId, CancellationToken ct)
    {
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            ;WITH ordered AS (
                SELECT sort_order, ROW_NUMBER() OVER (ORDER BY sort_order, created_at, task_id) AS row_num
                FROM teammy.tasks WHERE column_id = {columnId}
            )
            UPDATE ordered SET sort_order = row_num * {GAP};
            """, ct);
        var prev = await db.Tasks.Where(t => t.TaskId == prevId).Select(t => t.SortOrder).FirstAsync(ct);
        var next = await db.Tasks.Where(t => t.TaskId == nextId).Select(t => t.SortOrder).FirstAsync(ct);
        return prev + (next - prev) / 2m;
    }

    // Phân công
    public async Task ReplaceAssigneesAsync(Guid taskId, IEnumerable<Guid> userIds, CancellationToken ct)
    {
        var cur = await db.TaskAssignments.Where(a => a.TaskId == taskId).ToListAsync(ct);
        db.TaskAssignments.RemoveRange(cur);
        foreach (var uid in userIds.Distinct())
        {
            db.TaskAssignments.Add(new TaskAssignment
            {
                TaskAssignmentId = Guid.NewGuid(),
                TaskId = taskId,
                UserId = uid,
                AssignedAt = DateTime.UtcNow
            });
        }
        await db.SaveChangesAsync(ct);
    }

    // Bình luận
    public async Task<Guid> AddCommentAsync(Guid taskId, Guid userId, string content, CancellationToken ct)
    {
        var e = new Comment
        {
            CommentId = Guid.NewGuid(),
            TaskId = taskId,
            UserId = userId,
            Content = content,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        db.Comments.Add(e);
        await db.SaveChangesAsync(ct);
        return e.CommentId;
    }

    public Task UpdateCommentAsync(Guid commentId, string content, CancellationToken ct)
        => db.Comments.Where(x => x.CommentId == commentId)
            .ExecuteUpdateAsync(set => set.SetProperty(x => x.Content, content).SetProperty(x => x.UpdatedAt, DateTime.UtcNow), ct);

    public Task DeleteCommentAsync(Guid commentId, CancellationToken ct)
        => db.Comments.Where(x => x.CommentId == commentId).ExecuteDeleteAsync(ct);

    private static void ApplyBacklogProgress(BacklogItem backlog, bool columnIsDone)
    {
        backlog.Status = columnIsDone ? "completed" : "in_progress";
        backlog.UpdatedAt = DateTime.UtcNow;
    }

    private async Task UpdateLinkedBacklogAsync(Guid? backlogItemId, bool columnIsDone, CancellationToken ct)
    {
        if (backlogItemId is null) return;
        var backlog = await db.BacklogItems.FirstOrDefaultAsync(b => b.BacklogItemId == backlogItemId, ct);
        if (backlog is null) return;
        ApplyBacklogProgress(backlog, columnIsDone);
    }

    private async Task ResetBacklogAsync(Guid? backlogItemId, bool columnWasDone, CancellationToken ct)
    {
        if (backlogItemId is null) return;
        var backlog = await db.BacklogItems.FirstOrDefaultAsync(b => b.BacklogItemId == backlogItemId, ct);
        if (backlog is null) return;
        backlog.Status = columnWasDone ? "completed" : "ready";
        backlog.UpdatedAt = DateTime.UtcNow;
    }

}
