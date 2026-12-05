namespace Teammy.Infrastructure.Persistence.Models;

public partial class TaskFile
{
    public Guid FileId { get; set; }

    public Guid TaskId { get; set; }

    public Guid UploadedBy { get; set; }

    public string StorageKey { get; set; } = null!;

    public string FileName { get; set; } = null!;

    public string ContentType { get; set; } = null!;

    public long FileSize { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual TaskItem Task { get; set; } = null!;

    public virtual User Uploader { get; set; } = null!;
}
