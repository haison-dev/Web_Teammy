namespace Teammy.Infrastructure.Persistence.Models;

public partial class Announcement
{
    public Guid AnnouncementId { get; set; }

    public Guid? SemesterId { get; set; }

    public string Scope { get; set; } = null!;

    public string? TargetRole { get; set; }

    public Guid[]? TargetGroupIds { get; set; }

    public Guid[]? TargetUserIds { get; set; }

    public string Title { get; set; } = null!;

    public string Content { get; set; } = null!;

    public bool Pinned { get; set; }

    public DateTime PublishAt { get; set; }

    public DateTime? ExpireAt { get; set; }

    public Guid CreatedBy { get; set; }

    public virtual User CreatedByNavigation { get; set; } = null!;

    public virtual Semester? Semester { get; set; }

}
