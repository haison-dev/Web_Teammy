namespace Teammy.Infrastructure.Persistence.Models;

public partial class RecruitmentPost
{
    public Guid PostId { get; set; }

    public Guid SemesterId { get; set; }

    public string PostType { get; set; } = null!;

    public Guid? GroupId { get; set; }

    public Guid? UserId { get; set; }

    public Guid? MajorId { get; set; }

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public string? PositionNeeded { get; set; }

    public string Status { get; set; } = null!;

    public DateTime? ApplicationDeadline { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public string? RequiredSkills { get; set; }

    /// <summary>JSON dạng {"react":{"minLevel":3,"weight":3,"required":true}} cho các kỹ năng trong <see cref="RequiredSkills"/>.</summary>
    public string? RequiredSkillSpecs { get; set; }

    public virtual ICollection<Candidate> Candidates { get; set; } = new List<Candidate>();

    public virtual Group? Group { get; set; }

    public virtual Major? Major { get; set; }

    public virtual Semester Semester { get; set; } = null!;

    public virtual User? User { get; set; }
}
