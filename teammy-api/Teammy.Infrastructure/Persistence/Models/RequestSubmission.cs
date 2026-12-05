namespace Teammy.Infrastructure.Persistence.Models;

/// <summary>Một lần nộp bài của nhóm cho yêu cầu; kết quả duyệt của mentor nằm ngay trên lần nộp.</summary>
public partial class RequestSubmission
{
    public Guid SubmissionId { get; set; }

    public Guid RequestId { get; set; }

    public int Version { get; set; }

    public Guid SubmittedBy { get; set; }

    public string? Note { get; set; }

    public string? LinkUrl { get; set; }

    public DateTime SubmittedAt { get; set; }

    public string? Decision { get; set; }

    public string? ReviewComment { get; set; }

    public int? Rating { get; set; }

    public Guid? ReviewedBy { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public virtual MentorRequest Request { get; set; } = null!;

    public virtual User Submitter { get; set; } = null!;

    public virtual User? Reviewer { get; set; }

    public virtual ICollection<RequestSubmissionFile> Files { get; set; } = new List<RequestSubmissionFile>();
}
