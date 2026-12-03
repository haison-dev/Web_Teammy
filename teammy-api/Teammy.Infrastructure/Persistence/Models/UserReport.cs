namespace Teammy.Infrastructure.Persistence.Models;

public partial class UserReport
{
    public Guid ReportId { get; set; }

    public Guid ReporterId { get; set; }

    public string TargetType { get; set; } = null!;

    public Guid TargetId { get; set; }

    public Guid? SemesterId { get; set; }

    public string? Reason { get; set; }

    public string Source { get; set; } = "user";
    public Guid? TargetUserId { get; set; }
    public string? ContentSnapshot { get; set; }
    public string? MatchedTerms { get; set; }
    public string? Resolution { get; set; }
    public string? ResolutionNote { get; set; }
    public Guid? ResolvedBy { get; set; }
    public DateTime? ResolvedAt { get; set; }

    public string Status { get; set; } = null!;

    public Guid? AssignedTo { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual User? AssignedToNavigation { get; set; }

    public virtual User Reporter { get; set; } = null!;

    public virtual Semester? Semester { get; set; }
}
