namespace Teammy.Infrastructure.Persistence.Models;

public partial class DeliverableFile
{
    public Guid FileId { get; set; }

    public Guid SubmissionId { get; set; }

    public string FileName { get; set; } = null!;

    public string StorageKey { get; set; } = null!;

    public string ContentType { get; set; } = null!;

    public long SizeBytes { get; set; }

    public virtual DeliverableSubmission Submission { get; set; } = null!;
}
