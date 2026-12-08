using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Kanban.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Services;

namespace Teammy.Application.Kanban.Services;

public sealed class KanbanService(
    IKanbanReadOnlyQueries read,
    IKanbanRepository repo,
    IGroupAccessQueries access,
    IWorkspaceWriteService workspaceWrites,
    IActivityLogService activityLog,
    IWorkspaceNotifier workspace,
    ITaskFileRepository taskFiles,
    ITaskFileService taskFileService,
    ILogger<KanbanService> logger
) : IKanbanService
{
    // Bảng công việc
    public async Task<BoardVm> GetBoardAsync(Guid groupId, Guid currentUserId, BoardTaskFilter filter, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        var vm = await read.GetBoardAsync(groupId, filter, ct);
        if (vm is not null)
            return vm;

        // Người chỉ giám sát không tạo bảng mặc định thay cho nhóm.
        if (!await access.CanMonitorAllGroupsAsync(currentUserId, ct))
        {
            await workspaceWrites.InitializeBoardAsync(groupId, ct);
            vm = await read.GetBoardAsync(groupId, filter, ct);
        }

        return vm ?? new BoardVm(Guid.Empty, groupId, "Bảng công việc", [], 0);
    }

    // Cột
    public async Task<Guid> CreateColumnAsync(Guid groupId, Guid currentUserId, CreateColumnRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        var name = RequireText(req.ColumnName, "Vui lòng nhập tên cột.");

        var columnId = await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            var boardId = await repo.EnsureBoardForGroupAsync(groupId, ct);
            return await repo.CreateColumnAsync(boardId, name, req.Position, ct);
        }, ct);
        await PublishAsync(groupId, currentUserId, "column", "COLUMN_CREATED", columnId, $"đã thêm cột '{name}'.", null, ct);
        return columnId;
    }

    public async Task UpdateColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, UpdateColumnRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        var name = RequireText(req.ColumnName, "Vui lòng nhập tên cột.");
        await EnsureColumnInGroupAsync(groupId, columnId, ct);
        await workspaceWrites.ExecuteAsync(groupId, () => repo.UpdateColumnAsync(columnId, name, req.Position, req.IsDone, req.DueDate, ct), ct);
        await PublishAsync(groupId, currentUserId, "column", "COLUMN_UPDATED", columnId, $"đã cập nhật cột '{name}'.", null, ct);
    }

    public async Task DeleteColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        var name = await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            await EnsureColumnInGroupAsync(groupId, columnId, ct);
            var columnName = await read.GetColumnNameAsync(columnId, ct);
            await repo.DeleteColumnAsync(columnId, ct);
            return columnName;
        }, ct);
        await PublishAsync(groupId, currentUserId, "column", "COLUMN_DELETED", columnId, $"đã xóa cột '{name}'.", null, ct);
    }

    // Công việc
    public async Task<Guid> CreateTaskAsync(Guid groupId, Guid currentUserId, CreateTaskRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        var title = RequireText(req.Title, "Vui lòng nhập tiêu đề công việc.");
        await EnsureColumnInGroupAsync(groupId, req.ColumnId, ct);
        if (req.BacklogItemId is Guid backlogItemId)
            await EnsureBacklogAvailableAsync(groupId, backlogItemId, null, ct);
        if (req.AssigneeIds is { Count: > 0 })
            await EnsureAssigneesAreMembersAsync(groupId, req.AssigneeIds, ct);

        var taskId = await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            await repo.EnsureBoardForGroupAsync(groupId, ct);
            var taskId = await repo.CreateTaskAsync(groupId, req.ColumnId, title, req.Description, req.Priority, req.Status, req.DueDate, req.BacklogItemId, ct);
            if (req.AssigneeIds is { Count: > 0 })
                await repo.ReplaceAssigneesAsync(taskId, req.AssigneeIds, ct);
            return taskId;
        }, ct);

        await PublishAsync(groupId, currentUserId, "task", "TASK_CREATED", taskId, $"đã tạo công việc '{title}'.", null, ct);
        await NotifyAssignedAsync(groupId, currentUserId, taskId, title, req.AssigneeIds, ct);
        return taskId;
    }

    public async Task UpdateTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, UpdateTaskRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        var title = RequireText(req.Title, "Vui lòng nhập tiêu đề công việc.");
        var task = await GetTaskInGroupAsync(groupId, taskId, ct);
        if (req.ColumnId is Guid columnId)
            await EnsureColumnInGroupAsync(groupId, columnId, ct);

        // Guid.Empty nghĩa là gỡ liên kết backlog; chỉ kiểm tra khi đổi sang một hạng mục khác.
        if (req.BacklogItemId is Guid backlogItemId && backlogItemId != Guid.Empty && backlogItemId != task.BacklogItemId)
            await EnsureBacklogAvailableAsync(groupId, backlogItemId, taskId, ct);
        if (req.AssigneeIds is not null)
            await EnsureAssigneesAreMembersAsync(groupId, req.AssigneeIds, ct);

        await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            await repo.UpdateTaskAsync(taskId, req.ColumnId, title, req.Description, req.Priority, req.Status, req.DueDate, req.BacklogItemId, ct);
            if (req.AssigneeIds is not null)
                await repo.ReplaceAssigneesAsync(taskId, req.AssigneeIds, ct);
        }, ct);

        await PublishAsync(groupId, currentUserId, "task", "TASK_UPDATED", taskId, $"đã cập nhật công việc '{title}'.", null, ct);
        if (req.AssigneeIds is not null)
            await NotifyAssignedAsync(groupId, currentUserId, taskId, title, req.AssigneeIds.Except(task.AssigneeIds).ToList(), ct);
    }

    public async Task UnlinkBacklogAsync(Guid groupId, Guid taskId, Guid backlogItemId, Guid currentUserId, CancellationToken ct)
    {
        await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            await EnsureMemberAsync(groupId, currentUserId, ct);
            await repo.UnlinkBacklogAsync(groupId, taskId, backlogItemId, ct);
        }, ct);
        await PublishAsync(groupId, currentUserId, "task", "TASK_UPDATED", taskId, null, null, ct);
    }

    public async Task DeleteTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        var task = await GetTaskInGroupAsync(groupId, taskId, ct);
        var storedFiles = await taskFiles.ListStorageKeysAsync(taskId, ct);
        await workspaceWrites.ExecuteAsync(groupId, () => repo.DeleteTaskAsync(taskId, ct), ct);
        await taskFileService.DeleteStoredContentAsync(storedFiles, ct);
        await PublishAsync(groupId, currentUserId, "task", "TASK_DELETED", taskId, $"đã xóa công việc '{task.Title}'.", task.AssigneeIds, ct);
    }

    public async Task<MoveTaskResponse> MoveTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, MoveTaskRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        var task = await GetTaskInGroupAsync(groupId, taskId, ct);
        await EnsureColumnInGroupAsync(groupId, req.ColumnId, ct);
        var result = await workspaceWrites.ExecuteAsync(groupId, () => repo.MoveTaskAsync(taskId, req, ct), ct);

        // Sắp xếp lại trong cùng một cột chỉ cần cập nhật bảng, không đáng ghi vào nhật ký.
        if (task.ColumnId == req.ColumnId)
        {
            await PublishAsync(groupId, currentUserId, "task", "TASK_REORDERED", taskId, null, null, ct);
            return result;
        }

        var columnName = await read.GetColumnNameAsync(req.ColumnId, ct);
        await PublishAsync(groupId, currentUserId, "task", "TASK_MOVED", taskId,
            $"đã chuyển công việc '{task.Title}' sang cột '{columnName}'.", task.AssigneeIds, ct);
        return result;
    }

    public async Task ReplaceAssigneesAsync(Guid groupId, Guid taskId, Guid currentUserId, ReplaceAssigneesRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        var task = await GetTaskInGroupAsync(groupId, taskId, ct);
        var userIds = req.UserIds ?? [];
        await EnsureAssigneesAreMembersAsync(groupId, userIds, ct);
        await workspaceWrites.ExecuteAsync(groupId, () => repo.ReplaceAssigneesAsync(taskId, userIds, ct), ct);

        await PublishAsync(groupId, currentUserId, "task", "TASK_ASSIGNEES_CHANGED", taskId, $"đã đổi người thực hiện công việc '{task.Title}'.", null, ct);
        await NotifyAssignedAsync(groupId, currentUserId, taskId, task.Title, userIds.Except(task.AssigneeIds).ToList(), ct);
    }

    // Bình luận
    public async Task<Guid> AddCommentAsync(Guid groupId, Guid taskId, Guid currentUserId, CreateCommentRequest req, CancellationToken ct)
    {
        await EnsureMemberOrMentorAsync(groupId, currentUserId, ct);
        var content = RequireText(req.Content, "Vui lòng nhập nội dung bình luận.");
        var task = await GetTaskInGroupAsync(groupId, taskId, ct);
        var commentId = await workspaceWrites.ExecuteAsync(groupId, () => repo.AddCommentAsync(taskId, currentUserId, content, ct), ct);

        // Người được giao việc nhận thông báo ở chuông khi có bình luận mới.
        await PublishAsync(groupId, currentUserId, "comment", "COMMENT_ADDED", taskId,
            $"đã bình luận ở công việc '{task.Title}'.", task.AssigneeIds, ct);
        return commentId;
    }

    public async Task<IReadOnlyList<CommentVm>> GetCommentsAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        await GetTaskInGroupAsync(groupId, taskId, ct);
        return await read.GetCommentsAsync(taskId, ct);
    }

    public async Task UpdateCommentAsync(Guid groupId, Guid commentId, Guid currentUserId, UpdateCommentRequest req, CancellationToken ct)
    {
        await EnsureMemberOrMentorAsync(groupId, currentUserId, ct);
        var content = RequireText(req.Content, "Vui lòng nhập nội dung bình luận.");

        var comment = await read.GetCommentRefAsync(commentId, ct);
        if (comment is null || comment.GroupId != groupId)
            throw new NotFoundException("Không tìm thấy bình luận.");
        // Khác với xóa: trưởng nhóm không sửa nội dung thay người khác.
        if (comment.AuthorId != currentUserId)
            throw new ForbiddenException("Bạn chỉ được sửa bình luận của mình.");

        await workspaceWrites.ExecuteAsync(groupId, () => repo.UpdateCommentAsync(commentId, content, ct), ct);
        await PublishAsync(groupId, currentUserId, "comment", "COMMENT_UPDATED", commentId, null, null, ct);
    }

    public async Task DeleteCommentAsync(Guid groupId, Guid commentId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureMemberOrMentorAsync(groupId, currentUserId, ct);

        var comment = await read.GetCommentRefAsync(commentId, ct);
        if (comment is null || comment.GroupId != groupId)
            throw new NotFoundException("Không tìm thấy bình luận.");

        // Người viết xóa bình luận của mình; trưởng nhóm xóa được mọi bình luận trong nhóm.
        if (comment.AuthorId != currentUserId && !await access.IsLeaderAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn chỉ được xóa bình luận của mình.");

        await workspaceWrites.ExecuteAsync(groupId, () => repo.DeleteCommentAsync(commentId, ct), ct);
        await PublishAsync(groupId, currentUserId, "comment", "COMMENT_DELETED", commentId, null, null, ct);
    }

    /// <summary>
    /// Báo cho người đang mở workspace tải lại, ghi nhật ký của nhóm (nếu có nội dung) và đưa lên chuông của người nhận.
    /// Dữ liệu đã lưu xong nên lỗi realtime hay lỗi ghi nhật ký chỉ được ghi log, không làm hỏng thao tác của người dùng.
    /// </summary>
    private async Task PublishAsync(Guid groupId, Guid actorId, string entity, string action, Guid? entityId, string? message,
        IReadOnlyCollection<Guid>? notifyUserIds, CancellationToken ct)
    {
        try
        {
            await workspace.NotifyChangedAsync(new WorkspaceChangeDto(groupId, entity, action, entityId, actorId, DateTime.UtcNow), ct);
            if (message is null) return;

            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, entity, action)
            {
                GroupId = groupId,
                EntityId = entityId,
                Message = message,
                NotifyUserIds = notifyUserIds
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không gửi được cập nhật realtime của workspace {GroupId} ({Action}).", groupId, action);
        }
    }

    private async Task NotifyAssignedAsync(Guid groupId, Guid actorId, Guid taskId, string title,
        IReadOnlyCollection<Guid>? assigneeIds, CancellationToken ct)
    {
        var targets = assigneeIds?.Where(id => id != actorId).Distinct().ToList();
        if (targets is not { Count: > 0 }) return;

        try
        {
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "task", "TASK_ASSIGNED")
            {
                GroupId = groupId,
                EntityId = taskId,
                Message = $"đã giao công việc '{title}'.",
                NotifyUserIds = targets
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không gửi được thông báo giao việc của nhóm {GroupId}.", groupId);
        }
    }

    private async Task EnsureViewerAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.CanViewWorkspaceAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không được xem bảng công việc của nhóm.");
    }

    private async Task EnsureMemberOrMentorAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, userId, ct) && !await access.IsMentorAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không phải thành viên hoặc mentor của nhóm.");
    }

    private async Task EnsureMemberAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
    }

    private async Task EnsureLeaderAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.IsLeaderAsync(groupId, userId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm được quản lý cột.");
    }

    private async Task EnsureColumnInGroupAsync(Guid groupId, Guid columnId, CancellationToken ct)
    {
        if (await read.GetColumnGroupIdAsync(columnId, ct) != groupId)
            throw new NotFoundException("Không tìm thấy cột trong bảng của nhóm.");
    }

    private async Task<KanbanTaskRef> GetTaskInGroupAsync(Guid groupId, Guid taskId, CancellationToken ct)
    {
        var task = await read.GetTaskRefAsync(taskId, ct);
        if (task is null || task.GroupId != groupId)
            throw new NotFoundException("Không tìm thấy công việc trong nhóm.");
        return task;
    }

    private async Task EnsureBacklogAvailableAsync(Guid groupId, Guid backlogItemId, Guid? ignoreTaskId, CancellationToken ct)
    {
        var backlog = await read.GetBacklogRefAsync(backlogItemId, groupId, ignoreTaskId, ct)
            ?? throw new NotFoundException("Không tìm thấy hạng mục backlog trong nhóm.");
        if (string.Equals(backlog.Status, "archived", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Hạng mục backlog đã được lưu trữ.");
        if (backlog.LinkedToOtherTask)
            throw new ConflictException("Hạng mục backlog đã liên kết với công việc khác.");
    }

    private async Task EnsureAssigneesAreMembersAsync(Guid groupId, IReadOnlyCollection<Guid> userIds, CancellationToken ct)
    {
        if (!await access.AreAllMembersAsync(groupId, userIds, ct))
            throw new BadRequestException("Người thực hiện phải là thành viên của nhóm.");
    }

    private static string RequireText(string? value, string message)
        => string.IsNullOrWhiteSpace(value) ? throw new BadRequestException(message) : value.Trim();
}
