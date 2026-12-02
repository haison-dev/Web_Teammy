namespace Teammy.Infrastructure.Persistence.Models;

public partial class Invitation
{
    public Guid InvitationId { get; set; }

    public Guid InviteeUserId { get; set; }

    public Guid InvitedBy { get; set; }

    public string Status { get; set; } = null!;

    public string? Message { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? RespondedAt { get; set; }

    public DateTime? ExpiresAt { get; set; }

    public Guid GroupId { get; set; }

    public Guid? TopicId { get; set; }

    public virtual Group Group { get; set; } = null!;

    public virtual User InvitedByNavigation { get; set; } = null!;

    public virtual User InviteeUser { get; set; } = null!;

    public virtual Topic? Topic { get; set; }
}
