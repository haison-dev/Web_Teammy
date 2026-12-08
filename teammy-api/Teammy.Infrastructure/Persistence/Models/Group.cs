namespace Teammy.Infrastructure.Persistence.Models;

public partial class Group
{
    public Guid GroupId { get; set; }

    public Guid SemesterId { get; set; }

    public Guid? TopicId { get; set; }

    public Guid? MajorId { get; set; }

    public string Name { get; set; } = null!;

    public string? Description { get; set; }

    public int MaxMembers { get; set; }

    public string Status { get; set; } = null!;

    public string? Skills { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ICollection<Announcement> Announcements { get; set; } = new List<Announcement>();

    public virtual ICollection<BacklogItem> BacklogItems { get; set; } = new List<BacklogItem>();

    public virtual Board? Board { get; set; }

    public virtual ICollection<Candidate> Candidates { get; set; } = new List<Candidate>();

    public virtual ICollection<ChatSession> ChatSessions { get; set; } = new List<ChatSession>();

    public virtual ICollection<GroupMember> GroupMembers { get; set; } = new List<GroupMember>();

    public virtual ICollection<Invitation> Invitations { get; set; } = new List<Invitation>();

    public virtual Major? Major { get; set; }

    public ICollection<GroupMentor> Mentors { get; set; } = new List<GroupMentor>();

    public virtual ICollection<RecruitmentPost> RecruitmentPosts { get; set; } = new List<RecruitmentPost>();

    public virtual ICollection<Milestone> Milestones { get; set; } = new List<Milestone>();

    public virtual Semester Semester { get; set; } = null!;


    public virtual ICollection<TaskItem> Tasks { get; set; } = new List<TaskItem>();

    public virtual Topic? Topic { get; set; }

    public virtual ICollection<MentorRequest> MentorRequests { get; set; } = new List<MentorRequest>();

}
