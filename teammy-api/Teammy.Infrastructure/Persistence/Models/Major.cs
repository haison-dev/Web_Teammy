namespace Teammy.Infrastructure.Persistence.Models;

public partial class Major
{
    public Guid MajorId { get; set; }

    public string MajorName { get; set; } = null!;

    public virtual ICollection<Group> Groups { get; set; } = new List<Group>();

    public virtual ICollection<RecruitmentPost> RecruitmentPosts { get; set; } = new List<RecruitmentPost>();

    public virtual ICollection<Topic> Topics { get; set; } = new List<Topic>();

    public virtual ICollection<User> Users { get; set; } = new List<User>();
}
