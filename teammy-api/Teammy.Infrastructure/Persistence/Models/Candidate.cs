namespace Teammy.Infrastructure.Persistence.Models;

public partial class Candidate
{
    public Guid CandidateId { get; set; }

    public Guid PostId { get; set; }

    public Guid? ApplicantUserId { get; set; }

    public Guid? ApplicantGroupId { get; set; }

    public Guid? AppliedByUserId { get; set; }

    public string? Message { get; set; }

    public string Status { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Group? ApplicantGroup { get; set; }

    public virtual User? ApplicantUser { get; set; }

    public virtual User? AppliedByUser { get; set; }

    public virtual RecruitmentPost Post { get; set; } = null!;
}
