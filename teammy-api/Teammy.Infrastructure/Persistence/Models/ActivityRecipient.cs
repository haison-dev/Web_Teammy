namespace Teammy.Infrastructure.Persistence.Models;

public sealed class ActivityRecipient
{
    public Guid UserId { get; set; }
    public Guid ActivityId { get; set; }
    public DateTime? ReadAt { get; set; }
    public ActivityLog Activity { get; set; } = null!;
}
