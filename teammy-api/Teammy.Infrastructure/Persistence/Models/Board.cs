namespace Teammy.Infrastructure.Persistence.Models;

public partial class Board
{
    public Guid BoardId { get; set; }

    public Guid GroupId { get; set; }

    public string BoardName { get; set; } = null!;

    public string? Status { get; set; }

    public virtual ICollection<Column> Columns { get; set; } = new List<Column>();

    public virtual Group Group { get; set; } = null!;
}
