namespace Teammy.Infrastructure.Persistence.Models;

public partial class Milestone
{
    public Guid MilestoneId { get; set; }

    public Guid GroupId { get; set; }

    public string Name { get; set; } = null!;

    public string? Description { get; set; }

    public DateOnly? TargetDate { get; set; }

    public string Status { get; set; } = null!;

    public DateTime? CompletedAt { get; set; }

    public Guid CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual User CreatedByNavigation { get; set; } = null!;

    public virtual Group Group { get; set; } = null!;

    public virtual ICollection<MilestoneItem> MilestoneItems { get; set; } = new List<MilestoneItem>();
}
