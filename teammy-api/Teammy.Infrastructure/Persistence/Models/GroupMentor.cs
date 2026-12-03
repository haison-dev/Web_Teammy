namespace Teammy.Infrastructure.Persistence.Models;

public sealed class GroupMentor
{
    public Guid GroupId { get; set; }
    public Guid UserId { get; set; }
    public bool IsPrimary { get; set; }
    public Group Group { get; set; } = null!;
    public User User { get; set; } = null!;
}
