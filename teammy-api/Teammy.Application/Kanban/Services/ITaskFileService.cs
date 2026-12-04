using Teammy.Application.Kanban.Dtos;

namespace Teammy.Application.Kanban.Services;

public interface ITaskFileService
{
    Task<IReadOnlyList<TaskFileVm>> ListGroupFilesAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task<IReadOnlyList<TaskFileVm>> ListTaskFilesAsync(Guid groupId, Guid taskId, Guid currentUserId, CancellationToken ct);
    Task<Guid> UploadAsync(Guid groupId, Guid currentUserId, TaskFileUpload upload, CancellationToken ct);
    Task<TaskFileContent> OpenAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct);
    Task DeleteAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct);
    /// <summary>Xóa nội dung trên đĩa sau khi dòng task_files đã bị xóa dây chuyền (xóa công việc hoặc cột).</summary>
    Task DeleteStoredContentAsync(IReadOnlyList<string> storageKeys, CancellationToken ct);
}
