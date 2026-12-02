namespace Teammy.Infrastructure.Persistence.Models;

public partial class ChatSessionRead
{
    public Guid ChatSessionId { get; set; }

    public Guid UserId { get; set; }

    public DateTime LastReadAt { get; set; }

    public Guid? LastReadMessageId { get; set; }

    public virtual ChatSession ChatSession { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
