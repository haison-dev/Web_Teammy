namespace Teammy.Infrastructure.Persistence.Models;

public partial class Column
{
    public Guid ColumnId { get; set; }

    public Guid BoardId { get; set; }

    public string ColumnName { get; set; } = null!;

    public int Position { get; set; }

    public bool IsDone { get; set; }

    public DateTime? DueDate { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Board Board { get; set; } = null!;

    public virtual ICollection<TaskItem> Tasks { get; set; } = new List<TaskItem>();
}
