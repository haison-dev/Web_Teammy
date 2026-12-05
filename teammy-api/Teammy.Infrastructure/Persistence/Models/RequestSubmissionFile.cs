namespace Teammy.Infrastructure.Persistence.Models;

public partial class RequestSubmissionFile
{
    public Guid FileId { get; set; }

    public Guid SubmissionId { get; set; }

    public string StorageKey { get; set; } = null!;

    public string FileName { get; set; } = null!;

    public string ContentType { get; set; } = null!;

    public long FileSize { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual RequestSubmission Submission { get; set; } = null!;
}
