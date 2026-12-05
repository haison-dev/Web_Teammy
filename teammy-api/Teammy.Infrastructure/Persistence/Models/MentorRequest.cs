namespace Teammy.Infrastructure.Persistence.Models;

/// <summary>Yêu cầu mentor giao cho nhóm (ví dụ viết SRS); nhóm nộp bài, mentor duyệt, lặp đến khi đạt.</summary>
public partial class MentorRequest
{
    public Guid RequestId { get; set; }

    public Guid GroupId { get; set; }

    public Guid MentorId { get; set; }

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public DateTime? DueAt { get; set; }

    public string Status { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Group Group { get; set; } = null!;

    public virtual User Mentor { get; set; } = null!;

    public virtual ICollection<RequestSubmission> Submissions { get; set; } = new List<RequestSubmission>();
}
