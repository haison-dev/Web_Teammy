namespace Teammy.Infrastructure.Persistence.Models;

public partial class VwStudentsPool
{
    public Guid? UserId { get; set; }

    public string? DisplayName { get; set; }

    public Guid? MajorId { get; set; }

    public Guid? SemesterId { get; set; }

    public double? Gpa { get; set; }

    public Guid? DesiredPositionId { get; set; }

    public string? DesiredPositionName { get; set; }

    public string? Skills { get; set; }

    public string? PrimaryRole { get; set; }

    public bool? SkillsCompleted { get; set; }
}
