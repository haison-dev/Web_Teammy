namespace Teammy.Infrastructure.Persistence.Models;

/// <summary>Sản phẩm nhóm phải nộp theo một mốc lịch đồ án (báo cáo, mã nguồn, link demo...).</summary>
public partial class DeliverableRequirement
{
    public Guid RequirementId { get; set; }

    public Guid MilestoneId { get; set; }

    public string Name { get; set; } = null!;

    /// <summary>"file", "link" hoặc "any".</summary>
    public string Kind { get; set; } = null!;

    public string? Description { get; set; }

    public DateTime DueUtc { get; set; }

    public bool AllowResubmit { get; set; }

    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ScheduleMilestone Milestone { get; set; } = null!;

    public virtual ICollection<DeliverableSubmission> Submissions { get; set; } = new List<DeliverableSubmission>();
}
