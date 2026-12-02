namespace Teammy.Infrastructure.Persistence.Models;

public partial class BacklogItem
{
    public Guid BacklogItemId { get; set; }

    public Guid GroupId { get; set; }

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public string? Priority { get; set; }

    public string Status { get; set; } = null!;

    public string? Category { get; set; }

    public int? StoryPoints { get; set; }

    public Guid? OwnerUserId { get; set; }

    public Guid CreatedBy { get; set; }

    public DateTime? DueDate { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ICollection<MilestoneItem> MilestoneItems { get; set; } = new List<MilestoneItem>();

    public virtual User CreatedByNavigation { get; set; } = null!;

    public virtual Group Group { get; set; } = null!;

    public virtual User? OwnerUser { get; set; }

    public virtual ICollection<TaskItem> Tasks { get; set; } = new List<TaskItem>();
}
