namespace Teammy.Infrastructure.Persistence.Models;

public partial class TaskAssignment
{
    public Guid TaskAssignmentId { get; set; }

    public Guid TaskId { get; set; }

    public Guid UserId { get; set; }

    public DateTime AssignedAt { get; set; }

    public virtual TaskItem Task { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
