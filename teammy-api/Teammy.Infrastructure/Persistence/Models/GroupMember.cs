namespace Teammy.Infrastructure.Persistence.Models;

public partial class GroupMember
{
    public Guid GroupMemberId { get; set; }

    public Guid GroupId { get; set; }

    public Guid UserId { get; set; }

    public Guid SemesterId { get; set; }

    public string Status { get; set; } = null!;

    public DateTime JoinedAt { get; set; }

    public DateTime? LeftAt { get; set; }

    public virtual Group Group { get; set; } = null!;

    public virtual Semester Semester { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
