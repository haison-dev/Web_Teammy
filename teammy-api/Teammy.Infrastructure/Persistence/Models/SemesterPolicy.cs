namespace Teammy.Infrastructure.Persistence.Models;

public partial class SemesterPolicy
{
    public Guid SemesterId { get; set; }

    public DateOnly TeamSelfSelectStart { get; set; }

    public DateOnly TeamSelfSelectEnd { get; set; }

    public DateOnly TeamSuggestStart { get; set; }

    public DateOnly TopicSelfSelectStart { get; set; }

    public DateOnly TopicSelfSelectEnd { get; set; }

    public DateOnly TopicSuggestStart { get; set; }

    public int DesiredGroupSizeMin { get; set; }

    public int DesiredGroupSizeMax { get; set; }

    public int MaxGroupsPerMentor { get; set; } = 3;

    public virtual Semester Semester { get; set; } = null!;
}
