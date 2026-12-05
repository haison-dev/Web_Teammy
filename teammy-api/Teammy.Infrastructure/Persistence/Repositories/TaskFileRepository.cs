using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Kanban.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class TaskFileRepository(AppDbContext db) : ITaskFileRepository
{
    public async Task<IReadOnlyList<TaskFileVm>> ListByGroupAsync(Guid groupId, CancellationToken ct)
        => await Project(db.TaskFiles.AsNoTracking().Where(f => f.Task.GroupId == groupId)).ToListAsync(ct);

    public async Task<IReadOnlyList<TaskFileVm>> ListByTaskAsync(Guid taskId, CancellationToken ct)
        => await Project(db.TaskFiles.AsNoTracking().Where(f => f.TaskId == taskId)).ToListAsync(ct);

    public Task<TaskFileRecord?> FindAsync(Guid fileId, CancellationToken ct)
        => db.TaskFiles.AsNoTracking().Where(f => f.FileId == fileId)
            .Select(f => new TaskFileRecord(f.FileId, f.TaskId, f.Task.GroupId, f.UploadedBy, f.StorageKey, f.FileName, f.ContentType))
            .FirstOrDefaultAsync(ct);

    public async Task<Guid> AddAsync(Guid taskId, Guid uploadedBy, string storageKey, string fileName, string contentType, long size, CancellationToken ct)
    {
        var file = new TaskFile
        {
            FileId = Guid.NewGuid(), TaskId = taskId, UploadedBy = uploadedBy, StorageKey = storageKey,
            FileName = fileName, ContentType = contentType, FileSize = size, CreatedAt = DateTime.UtcNow
        };
        db.TaskFiles.Add(file);
        await db.SaveChangesAsync(ct);
        return file.FileId;
    }

    public Task DeleteAsync(Guid fileId, CancellationToken ct)
        => db.TaskFiles.Where(f => f.FileId == fileId).ExecuteDeleteAsync(ct);

    public async Task<IReadOnlyList<string>> ListStorageKeysAsync(Guid? taskId, Guid? columnId, CancellationToken ct)
        => await db.TaskFiles.AsNoTracking()
            .Where(f => (taskId != null && f.TaskId == taskId) || (columnId != null && f.Task.ColumnId == columnId))
            .Select(f => f.StorageKey).ToListAsync(ct);

    private static IQueryable<TaskFileVm> Project(IQueryable<TaskFile> files)
        => files.OrderByDescending(f => f.CreatedAt).Select(f => new TaskFileVm(f.FileId, f.TaskId, f.FileName, f.ContentType, f.FileSize,
            f.UploadedBy, f.Uploader.DisplayName, f.CreatedAt, "groups/" + f.Task.GroupId + "/board/files/" + f.FileId + "/download"));
}
