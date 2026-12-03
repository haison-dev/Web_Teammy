namespace Teammy.Infrastructure.Persistence.Models;

public partial class TaskItem
{
    public Guid TaskId { get; set; }

    public Guid GroupId { get; set; }

    public Guid ColumnId { get; set; }

    public Guid? BacklogItemId { get; set; }

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public string? Priority { get; set; }

    public string? Status { get; set; }

    public DateTime? DueDate { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public decimal SortOrder { get; set; }

    /// <summary>Lúc công việc vào cột hoàn thành; null khi chưa xong (rời cột hoàn thành thì xóa).</summary>
    public DateTime? CompletedAt { get; set; }

    public virtual Column Column { get; set; } = null!;

    public virtual ICollection<Comment> Comments { get; set; } = new List<Comment>();

    public virtual Group Group { get; set; } = null!;


    public virtual ICollection<TaskAssignment> TaskAssignments { get; set; } = new List<TaskAssignment>();

    public virtual BacklogItem? BacklogItem { get; set; }
}
