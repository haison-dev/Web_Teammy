namespace Teammy.Infrastructure.Persistence.Models;

public partial class ScheduleMilestone
{
    public Guid MilestoneId { get; set; }

    public Guid SemesterId { get; set; }

    public string Name { get; set; } = null!;

    public string Kind { get; set; } = null!;

    public int SortOrder { get; set; }

    public string? Description { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Semester Semester { get; set; } = null!;

    public virtual ICollection<ScheduleSession> Sessions { get; set; } = new List<ScheduleSession>();
}
