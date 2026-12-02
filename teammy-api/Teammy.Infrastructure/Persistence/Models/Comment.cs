namespace Teammy.Infrastructure.Persistence.Models;

public partial class Comment
{
    public Guid CommentId { get; set; }

    public Guid TaskId { get; set; }

    public Guid UserId { get; set; }

    public string Content { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual TaskItem Task { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
