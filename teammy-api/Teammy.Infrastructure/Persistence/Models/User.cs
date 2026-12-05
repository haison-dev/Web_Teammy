namespace Teammy.Infrastructure.Persistence.Models;

public partial class User
{
    public Guid UserId { get; set; }

    public string Email { get; set; } = null!;

    public string? PasswordHash { get; set; }
    public Guid SecurityStamp { get; set; }
    public bool MustChangePassword { get; set; }
    public DateTime? TempPasswordExpiresAt { get; set; }
    public DateTime? PasswordChangedAt { get; set; }

    public bool EmailVerified { get; set; }

    public string DisplayName { get; set; } = null!;

    public string? AvatarUrl { get; set; }

    public string? Phone { get; set; }

    public string? StudentCode { get; set; }

    public string? Gender { get; set; }

    public Guid? MajorId { get; set; }

    public double? Gpa { get; set; }

    public Guid? DesiredPositionId { get; set; }

    public string? PortfolioUrl { get; set; }

    public string? Skills { get; set; }

    /// <summary>JSON dạng {"react":3}: cấp độ 1–4 của từng kỹ năng trong <see cref="Skills"/>; thiếu khóa nghĩa là chưa tự đánh giá.</summary>
    public string? SkillLevels { get; set; }

    public bool SkillsCompleted { get; set; }

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ICollection<Announcement> Announcements { get; set; } = new List<Announcement>();

    public virtual ICollection<BacklogItem> BacklogItemcreatedBies { get; set; } = new List<BacklogItem>();

    public virtual ICollection<BacklogItem> BacklogItemownerUsers { get; set; } = new List<BacklogItem>();

    public virtual ICollection<Candidate> CandidateapplicantUsers { get; set; } = new List<Candidate>();

    public virtual ICollection<Candidate> CandidateappliedByUsers { get; set; } = new List<Candidate>();

    public virtual ICollection<Comment> Comments { get; set; } = new List<Comment>();

    public virtual ICollection<GroupMember> GroupMembers { get; set; } = new List<GroupMember>();



    public virtual ICollection<Invitation> InvitationInvitedByNavigations { get; set; } = new List<Invitation>();

    public virtual ICollection<Invitation> InvitationinviteeUsers { get; set; } = new List<Invitation>();

    public virtual Major? Major { get; set; }

    public virtual PositionList? DesiredPosition { get; set; }

    public virtual ICollection<Message> Messages { get; set; } = new List<Message>();

    public virtual ICollection<Milestone> MilestoneCreatedBies { get; set; } = new List<Milestone>();

    public virtual ICollection<RecruitmentPost> RecruitmentPosts { get; set; } = new List<RecruitmentPost>();


    public virtual ICollection<TaskAssignment> TaskAssignments { get; set; } = new List<TaskAssignment>();

    public virtual ICollection<Topic> Topics { get; set; } = new List<Topic>();

    public virtual ICollection<UserReport> UserReportAssignedToNavigations { get; set; } = new List<UserReport>();

    public virtual ICollection<UserReport> UserReportreporters { get; set; } = new List<UserReport>();

    public virtual ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();

    public virtual ICollection<Topic> TopicsNavigation { get; set; } = new List<Topic>();

    public virtual ICollection<ChatSessionParticipant> ChatSessionParticipants { get; set; } = new List<ChatSessionParticipant>();

    public virtual ICollection<GroupFeedback> GroupFeedbackmentorUsers { get; set; } = new List<GroupFeedback>();

    public virtual ICollection<GroupFeedback> GroupFeedbackacknowledgedBies { get; set; } = new List<GroupFeedback>();
}
