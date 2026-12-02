namespace Teammy.Infrastructure.Persistence.Models;

public partial class GroupMemberRole
{
    public Guid GroupMemberRoleId { get; set; }

    public Guid GroupMemberId { get; set; }

    public string RoleName { get; set; } = null!;

    public Guid? AssignedBy { get; set; }

    public DateTime AssignedAt { get; set; }
}
