namespace Teammy.Infrastructure.Persistence.Models;

public class ActivityLog
{
    public Guid ActivityId { get; set; }
    public Guid? GroupId { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public Guid? EntityId { get; set; }
    public string Action { get; set; } = string.Empty;
    public Guid ActorId { get; set; }
    public Guid? TargetUserId { get; set; }
    public string? Message { get; set; }
    public string? Metadata { get; set; }
    public string Status { get; set; } = "success";
    public string? Platform { get; set; }
    public string Severity { get; set; } = "info";
    public DateTime CreatedAt { get; set; }

    public virtual User? Actor { get; set; }
    public virtual User? TargetUser { get; set; }
    public virtual Group? Group { get; set; }
}
