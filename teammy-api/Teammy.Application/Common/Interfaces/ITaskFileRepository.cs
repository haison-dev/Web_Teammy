using Teammy.Application.Kanban.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface ITaskFileRepository
{
    Task<IReadOnlyList<TaskFileVm>> ListByGroupAsync(Guid groupId, CancellationToken ct);
    Task<IReadOnlyList<TaskFileVm>> ListByTaskAsync(Guid taskId, CancellationToken ct);
    Task<TaskFileRecord?> FindAsync(Guid fileId, CancellationToken ct);
    Task<Guid> AddAsync(Guid taskId, Guid uploadedBy, string storageKey, string fileName, string contentType, long size, CancellationToken ct);
    Task DeleteAsync(Guid fileId, CancellationToken ct);
    /// <summary>Khóa lưu trữ của tệp thuộc một công việc hoặc mọi công việc trong một cột, lấy trước khi xóa dây chuyền.</summary>
    Task<IReadOnlyList<string>> ListStorageKeysAsync(Guid? taskId, Guid? columnId, CancellationToken ct);
}
