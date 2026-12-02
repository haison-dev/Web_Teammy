using Teammy.Application.Common.Exceptions;
using Teammy.Application.Kanban.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Kanban.Services;

public sealed class KanbanService(
    IKanbanReadOnlyQueries read,
    IKanbanRepository repo,
    IGroupAccessQueries access,
    IUnitOfWork unitOfWork
) : IKanbanService
{
    // Bảng công việc
    public async Task<BoardVm> GetBoardAsync(Guid groupId, Guid currentUserId, string? status, int? page, int? pageSize, CancellationToken ct)
    {
        await EnsureMemberOrMentorAsync(groupId, currentUserId, ct);
        await repo.EnsureBoardForGroupAsync(groupId, ct);
        var vm = await read.GetBoardAsync(groupId, status, page, pageSize, ct);
        return vm ?? throw new NotFoundException("Không tìm thấy bảng công việc.");
    }

    // Cột
    public async Task<Guid> CreateColumnAsync(Guid groupId, Guid currentUserId, CreateColumnRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        var name = RequireText(req.ColumnName, "Vui lòng nhập tên cột.");

        var boardId = await repo.EnsureBoardForGroupAsync(groupId, ct);
        return await repo.CreateColumnAsync(boardId, name, req.Position, ct);
    }

    public async Task UpdateColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, UpdateColumnRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        var name = RequireText(req.ColumnName, "Vui lòng nhập tên cột.");
        await EnsureColumnInGroupAsync(groupId, columnId, ct);
        await repo.UpdateColumnAsync(columnId, name, req.Position, req.IsDone, req.DueDate, ct);
    }

    public async Task DeleteColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        await EnsureColumnInGroupAsync(groupId, columnId, ct);
        await repo.DeleteColumnAsync(columnId, ct);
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

        return await unitOfWork.ExecuteAsync(async () =>
        {
            await repo.EnsureBoardForGroupAsync(groupId, ct);
            var taskId = await repo.CreateTaskAsync(groupId, req.ColumnId, title, req.Description, req.Priority, req.Status, req.DueDate, req.BacklogItemId, ct);
            if (req.AssigneeIds is { Count: > 0 })
                await repo.ReplaceAssigneesAsync(taskId, req.AssigneeIds, ct);
            return taskId;
        }, ct);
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

        await unitOfWork.ExecuteAsync(async () =>
        {
            await repo.UpdateTaskAsync(taskId, req.ColumnId, title, req.Description, req.Priority, req.Status, req.DueDate, req.BacklogItemId, ct);
            if (req.AssigneeIds is not null)
                await repo.ReplaceAssigneesAsync(taskId, req.AssigneeIds, ct);
        }, ct);
    }

    public async Task DeleteTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        await GetTaskInGroupAsync(groupId, taskId, ct);
        await repo.DeleteTaskAsync(taskId, ct);
    }

    public async Task<MoveTaskResponse> MoveTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, MoveTaskRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        await GetTaskInGroupAsync(groupId, taskId, ct);
        await EnsureColumnInGroupAsync(groupId, req.ColumnId, ct);
        return await repo.MoveTaskAsync(taskId, req, ct);
    }

    public async Task ReplaceAssigneesAsync(Guid groupId, Guid taskId, Guid currentUserId, ReplaceAssigneesRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        await GetTaskInGroupAsync(groupId, taskId, ct);
        var userIds = req.UserIds ?? [];
        await EnsureAssigneesAreMembersAsync(groupId, userIds, ct);
        await repo.ReplaceAssigneesAsync(taskId, userIds, ct);
    }

    // Bình luận
    public async Task<Guid> AddCommentAsync(Guid groupId, Guid taskId, Guid currentUserId, CreateCommentRequest req, CancellationToken ct)
    {
        await EnsureMemberOrMentorAsync(groupId, currentUserId, ct);
        var content = RequireText(req.Content, "Vui lòng nhập nội dung bình luận.");
        await GetTaskInGroupAsync(groupId, taskId, ct);
        return await repo.AddCommentAsync(taskId, currentUserId, content, ct);
    }

    public async Task<IReadOnlyList<CommentVm>> GetCommentsAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureMemberOrMentorAsync(groupId, currentUserId, ct);
        await GetTaskInGroupAsync(groupId, taskId, ct);
        return await read.GetCommentsAsync(taskId, ct);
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

        await repo.DeleteCommentAsync(commentId, ct);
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
