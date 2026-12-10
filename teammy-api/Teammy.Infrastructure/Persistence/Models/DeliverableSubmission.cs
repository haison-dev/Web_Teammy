namespace Teammy.Infrastructure.Persistence.Models;

/// <summary>Một lần nộp sản phẩm của nhóm cho yêu cầu nộp.</summary>
public partial class DeliverableSubmission
{
    public Guid SubmissionId { get; set; }

    public Guid RequirementId { get; set; }

    public Guid GroupId { get; set; }

    public int Version { get; set; }

    public Guid SubmittedBy { get; set; }

    public DateTime SubmittedAt { get; set; }

    public string? LinkUrl { get; set; }

    public string? Note { get; set; }

    public virtual DeliverableRequirement Requirement { get; set; } = null!;

    public virtual Group Group { get; set; } = null!;

    public virtual User Submitter { get; set; } = null!;

    public virtual ICollection<DeliverableFile> Files { get; set; } = new List<DeliverableFile>();
}
