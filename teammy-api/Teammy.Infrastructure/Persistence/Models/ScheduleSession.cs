namespace Teammy.Infrastructure.Persistence.Models;

public partial class ScheduleSession
{
    public Guid SessionId { get; set; }

    public Guid MilestoneId { get; set; }

    public Guid GroupId { get; set; }

    public DateTime StartUtc { get; set; }

    public DateTime EndUtc { get; set; }

    public bool IsTimeTbd { get; set; }

    public string Room { get; set; } = null!;

    public string? Note { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ScheduleMilestone Milestone { get; set; } = null!;

    public virtual Group Group { get; set; } = null!;

    public virtual ICollection<ScheduleSessionLecturer> Lecturers { get; set; } = new List<ScheduleSessionLecturer>();
}
