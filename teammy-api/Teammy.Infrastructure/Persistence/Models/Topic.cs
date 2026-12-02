namespace Teammy.Infrastructure.Persistence.Models;

public partial class Topic
{
    public Guid TopicId { get; set; }

    public Guid SemesterId { get; set; }

    public Guid? MajorId { get; set; }

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public string? Skills { get; set; }

    public string Status { get; set; } = null!;

    public Guid CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual User CreatedByNavigation { get; set; } = null!;

    public virtual Group? Group { get; set; }

    public virtual Major? Major { get; set; }

    public virtual Semester Semester { get; set; } = null!;

    public virtual ICollection<User> Mentors { get; set; } = new List<User>();

    public virtual ICollection<Invitation> Invitations { get; set; } = new List<Invitation>();
}
