namespace Teammy.Application.Kanban.Dtos;

/// <summary>Tệp đính kèm của công việc. DownloadPath tương đối với gốc API (không có tiền tố "api/").</summary>
public sealed record TaskFileVm(Guid FileId, Guid TaskId, string FileName, string ContentType, long FileSize,
    Guid UploadedBy, string? UploadedByName, DateTime CreatedAt, string DownloadPath);

public sealed record TaskFileUpload(Guid TaskId, string FileName, string? ContentType, long Length, Stream Content);

public sealed record TaskFileContent(Stream Content, string FileName, string ContentType);

/// <summary>Dòng task_files kèm nhóm của công việc, dùng để kiểm tra quyền và xóa tệp trên đĩa.</summary>
public sealed record TaskFileRecord(Guid FileId, Guid TaskId, Guid GroupId, Guid UploadedBy, string StorageKey,
    string FileName, string ContentType);
