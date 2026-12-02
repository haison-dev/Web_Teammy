namespace Teammy.Infrastructure.Persistence.Models;

public partial class StudentSemester
{
    public Guid UserId { get; set; }

    public Guid SemesterId { get; set; }

    public bool IsCurrent { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Semester Semester { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
