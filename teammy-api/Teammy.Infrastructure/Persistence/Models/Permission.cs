namespace Teammy.Infrastructure.Persistence.Models;

public partial class Permission
{
    public string PermissionKey { get; set; } = null!;

    public string Module { get; set; } = null!;

    public string Name { get; set; } = null!;

    public string Description { get; set; } = null!;

    public bool IsLockedForAdmin { get; set; }

    public bool IsDeprecated { get; set; }

    public virtual ICollection<RolePermission> RolePermissions { get; set; } = new List<RolePermission>();
}
