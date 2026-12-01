using Teammy.Application.Common.Exceptions;
using Teammy.Application.Kanban.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Kanban.Services;

public sealed class KanbanService(
    IKanbanReadOnlyQueries read,
    IKanbanRepository repo,
    IGroupAccessQueries access
) : IKanbanService
{
    // Bảng công việc
    public async Task<BoardVm> GetBoardAsync(Guid groupId, Guid currentUserId, string? status, int? page, int? pageSize, CancellationToken ct)
    {
        if (!await HasMemberOrMentorAccess(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên hoặc mentor của nhóm.");
        await repo.EnsureBoardForGroupAsync(groupId, ct); 
        var vm = await read.GetBoardAsync(groupId, status, page, pageSize, ct);
        return vm ?? throw new NotFoundException("Không tìm thấy bảng công việc.");
    }

    // Cột
    public async Task<Guid> CreateColumnAsync(Guid groupId, Guid currentUserId, CreateColumnRequest req, CancellationToken ct)
    {
        if (!await access.IsLeaderAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm được quản lý cột.");

        var boardId = await repo.EnsureBoardForGroupAsync(groupId, ct);
        return await repo.CreateColumnAsync(boardId, req.ColumnName.Trim(), req.Position, ct);
    }

    public async Task UpdateColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, UpdateColumnRequest req, CancellationToken ct)
    {
        if (!await access.IsLeaderAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm được quản lý cột.");
        await repo.UpdateColumnAsync(columnId, req.ColumnName.Trim(), req.Position, req.IsDone, req.DueDate, ct);
    }

    public async Task DeleteColumnAsync(Guid groupId, Guid columnId, Guid currentUserId, CancellationToken ct)
    {
        if (!await access.IsLeaderAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm được quản lý cột.");
        await repo.DeleteColumnAsync(columnId, ct);
    }

    // Công việc
    public async Task<Guid> CreateTaskAsync(Guid groupId, Guid currentUserId, CreateTaskRequest req, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
        await repo.EnsureBoardForGroupAsync(groupId, ct);
        var taskId = await repo.CreateTaskAsync(groupId, req.ColumnId, req.Title.Trim(), req.Description, req.Priority, req.Status, req.DueDate, req.BacklogItemId, ct);
        
        // Gán người thực hiện nếu có
        if (req.AssigneeIds is not null && req.AssigneeIds.Count > 0)
        {
            await repo.ReplaceAssigneesAsync(taskId, req.AssigneeIds, ct);
        }
        
        return taskId;
    }

    public async Task UpdateTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, UpdateTaskRequest req, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
        await repo.UpdateTaskAsync(taskId, req.ColumnId, req.Title.Trim(), req.Description, req.Priority, req.Status, req.DueDate, req.BacklogItemId, ct);
        
        // Cập nhật người thực hiện nếu có
        if (req.AssigneeIds is not null)
        {
            await repo.ReplaceAssigneesAsync(taskId, req.AssigneeIds, ct);
        }
    }

    public async Task DeleteTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
        await repo.DeleteTaskAsync(taskId, ct);
    }

    public async Task<MoveTaskResponse> MoveTaskAsync(Guid groupId, Guid taskId, Guid currentUserId, MoveTaskRequest req, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
        return await repo.MoveTaskAsync(groupId, taskId, req, ct);
    }

    public async Task ReplaceAssigneesAsync(Guid groupId, Guid taskId, Guid currentUserId, ReplaceAssigneesRequest req, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
        await repo.ReplaceAssigneesAsync(taskId, req.UserIds, ct);
    }

    // Bình luận
    public async Task<Guid> AddCommentAsync(Guid groupId, Guid taskId, Guid currentUserId, CreateCommentRequest req, CancellationToken ct)
    {
        if (!await HasMemberOrMentorAccess(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên hoặc mentor của nhóm.");
        return await repo.AddCommentAsync(taskId, currentUserId, req.Content.Trim(), ct);
    }

    public async Task<IReadOnlyList<CommentVm>> GetCommentsAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct)
    {
        if (!await HasMemberOrMentorAccess(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên hoặc mentor của nhóm.");
        return await read.GetCommentsAsync(taskId, ct);
    }

    public async Task DeleteCommentAsync(Guid groupId, Guid commentId, Guid currentUserId, CancellationToken ct)
    {
        if (!await HasMemberOrMentorAccess(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không phải thành viên hoặc mentor của nhóm.");
        await repo.DeleteCommentAsync(commentId, currentUserId, ct);
    }

    private async Task<bool> HasMemberOrMentorAccess(Guid groupId, Guid userId, CancellationToken ct)
        => await access.IsMemberAsync(groupId, userId, ct)
           || await access.IsMentorAsync(groupId, userId, ct);

}
