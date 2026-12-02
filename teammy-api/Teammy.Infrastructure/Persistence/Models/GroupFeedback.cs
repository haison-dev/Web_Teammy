namespace Teammy.Infrastructure.Persistence.Models;

public partial class GroupFeedback
{
    public Guid FeedbackId { get; set; }

    public Guid GroupId { get; set; }

    public Guid SemesterId { get; set; }

    public Guid MentorId { get; set; }

    public string? Category { get; set; }

    public string Summary { get; set; } = null!;

    public string? Details { get; set; }

    public int? Rating { get; set; }

    public string? Blockers { get; set; }

    public string? NextSteps { get; set; }

    public string Status { get; set; } = null!;

    public Guid? AcknowledgedBy { get; set; }

    public string? AcknowledgedNote { get; set; }

    public DateTime? AcknowledgedAt { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual User? AcknowledgedByNavigation { get; set; }

    public virtual Group Group { get; set; } = null!;

    public virtual User Mentor { get; set; } = null!;

    public virtual Semester Semester { get; set; } = null!;
}
