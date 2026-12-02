namespace Teammy.Infrastructure.Persistence.Models;

public partial class MilestoneItem
{
    public Guid MilestoneItemId { get; set; }

    public Guid MilestoneId { get; set; }

    public Guid BacklogItemId { get; set; }

    public DateTime AddedAt { get; set; }

    public virtual BacklogItem BacklogItem { get; set; } = null!;

    public virtual Milestone Milestone { get; set; } = null!;
}
