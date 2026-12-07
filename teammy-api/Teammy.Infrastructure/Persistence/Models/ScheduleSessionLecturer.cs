namespace Teammy.Infrastructure.Persistence.Models;

public partial class ScheduleSessionLecturer
{
    public Guid SessionId { get; set; }

    public Guid LecturerId { get; set; }

    public virtual ScheduleSession Session { get; set; } = null!;

    public virtual User Lecturer { get; set; } = null!;
}
