namespace Teammy.Infrastructure.Persistence.Models;

public partial class RolePermission
{
    public Guid RoleId { get; set; }

    public string PermissionKey { get; set; } = null!;

    public virtual Role Role { get; set; } = null!;

    public virtual Permission Permission { get; set; } = null!;
}
