using Microsoft.Extensions.Logging;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Services;
using Teammy.Application.Kanban.Dtos;

namespace Teammy.Application.Kanban.Services;

public sealed class TaskFileService(
    ITaskFileRepository files,
    IFileStorage storage,
    IKanbanReadOnlyQueries kanban,
    IGroupAccessQueries access,
    IWorkspaceWriteService workspaceWrites,
    IWorkspaceNotifier workspace,
    ILogger<TaskFileService> logger) : ITaskFileService
{
    public const long MaxFileSize = 10 * 1024 * 1024;

    // Chỉ nhận tài liệu, ảnh và tệp nén thường dùng trong đồ án; không nhận tệp chạy được.
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".md", ".csv",
        ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".zip", ".rar", ".7z", ".json", ".sql"
    };

    public async Task<IReadOnlyList<TaskFileVm>> ListGroupFilesAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        return await files.ListByGroupAsync(groupId, ct);
    }

    public async Task<IReadOnlyList<TaskFileVm>> ListTaskFilesAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        await EnsureTaskInGroupAsync(groupId, taskId, ct);
        return await files.ListByTaskAsync(taskId, ct);
    }

    public async Task<Guid> UploadAsync(Guid groupId, Guid currentUserId, TaskFileUpload upload, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ thành viên nhóm được tải tệp lên.");
        await EnsureTaskInGroupAsync(groupId, upload.TaskId, ct);

        var fileName = Path.GetFileName(upload.FileName ?? "").Trim();
        if (fileName.Length == 0 || fileName.Length > 255)
            throw new BadRequestException("Tên tệp không hợp lệ.");
        if (upload.Length <= 0)
            throw new BadRequestException("Tệp rỗng.");
        if (upload.Length > MaxFileSize)
            throw new BadRequestException("Tệp vượt quá 10 MB.");
        var extension = Path.GetExtension(fileName);
        if (!AllowedExtensions.Contains(extension))
            throw new BadRequestException("Không hỗ trợ loại tệp này.");

        // Lưu nội dung trước; ghi DB lỗi (vd. nhóm vừa bị khóa ghi) thì xóa lại tệp vừa lưu.
        var key = await storage.SaveAsync(upload.Content, extension, ct);
        try
        {
            var contentType = string.IsNullOrWhiteSpace(upload.ContentType) ? "application/octet-stream" : upload.ContentType.Trim();
            var fileId = await workspaceWrites.ExecuteAsync(groupId,
                () => files.AddAsync(upload.TaskId, currentUserId, key, fileName, contentType[..Math.Min(contentType.Length, 100)], upload.Length, ct), ct);
            await NotifyAsync(groupId, currentUserId, "FILE_UPLOADED", fileId, ct);
            return fileId;
        }
        catch
        {
            await storage.DeleteAsync(key, CancellationToken.None);
            throw;
        }
    }

    public async Task<TaskFileContent> OpenAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        var file = await FindInGroupAsync(groupId, fileId, ct);
        var content = await storage.OpenReadAsync(file.StorageKey, ct)
            ?? throw new NotFoundException("Nội dung tệp không còn trên máy chủ.");
        return new TaskFileContent(content, file.FileName, file.ContentType);
    }

    public async Task DeleteAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ thành viên nhóm được xóa tệp.");
        var file = await FindInGroupAsync(groupId, fileId, ct);
        // Người tải lên xóa tệp của mình; trưởng nhóm xóa được mọi tệp trong nhóm.
        if (file.UploadedBy != currentUserId && !await access.IsLeaderAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn chỉ được xóa tệp do mình tải lên.");

        await workspaceWrites.ExecuteAsync(groupId, () => files.DeleteAsync(fileId, ct), ct);
        await DeleteStoredContentAsync([file.StorageKey], ct);
        await NotifyAsync(groupId, currentUserId, "FILE_DELETED", fileId, ct);
    }

    public async Task DeleteStoredContentAsync(IReadOnlyList<string> storageKeys, CancellationToken ct)
    {
        foreach (var key in storageKeys)
        {
            try
            {
                await storage.DeleteAsync(key, ct);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                // Dòng dữ liệu đã xóa; tệp sót trên đĩa không ảnh hưởng người dùng nên chỉ ghi log.
                logger.LogWarning(ex, "Không xóa được tệp {StorageKey} trên đĩa.", key);
            }
        }
    }

    private async Task EnsureViewerAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.CanViewWorkspaceAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không được xem tệp của nhóm.");
    }

    private async Task EnsureTaskInGroupAsync(Guid groupId, Guid taskId, CancellationToken ct)
    {
        var task = await kanban.GetTaskRefAsync(taskId, ct);
        if (task is null || task.GroupId != groupId)
            throw new NotFoundException("Không tìm thấy công việc trong nhóm.");
    }

    private async Task<TaskFileRecord> FindInGroupAsync(Guid groupId, Guid fileId, CancellationToken ct)
    {
        var file = await files.FindAsync(fileId, ct);
        return file is null || file.GroupId != groupId ? throw new NotFoundException("Không tìm thấy tệp trong nhóm.") : file;
    }

    private async Task NotifyAsync(Guid groupId, Guid actorId, string action, Guid fileId, CancellationToken ct)
    {
        try
        {
            await workspace.NotifyChangedAsync(new WorkspaceChangeDto(groupId, "file", action, fileId, actorId, DateTime.UtcNow), ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không gửi được sự kiện workspace cho nhóm {GroupId}.", groupId);
        }
    }
}
