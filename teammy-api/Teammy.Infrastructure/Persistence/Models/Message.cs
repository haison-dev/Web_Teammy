namespace Teammy.Infrastructure.Persistence.Models;

public partial class Message
{
    public Guid MessageId { get; set; }

    public Guid ChatSessionId { get; set; }

    public Guid SenderId { get; set; }

    public string? Type { get; set; }

    public string Content { get; set; } = null!;

    public bool IsPinned { get; set; }

    public DateTime? PinnedAt { get; set; }

    public Guid? PinnedBy { get; set; }

    public bool IsDeleted { get; set; }

    public DateTime? DeletedAt { get; set; }

    public Guid? DeletedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ChatSession ChatSession { get; set; } = null!;

    public virtual User Sender { get; set; } = null!;
}
