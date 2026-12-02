namespace Teammy.Infrastructure.Persistence.Models;

public partial class PositionList
{
    public Guid PositionId { get; set; }

    public Guid MajorId { get; set; }

    public string PositionName { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public virtual Major Major { get; set; } = null!;

    public virtual ICollection<User> Users { get; set; } = new List<User>();
}
