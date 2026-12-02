namespace Teammy.Infrastructure.Persistence.Models;

public partial class ChatSessionParticipant
{
    public Guid ChatSessionId { get; set; }

    public Guid UserId { get; set; }

    public DateTime JoinedAt { get; set; }

    public virtual ChatSession ChatSession { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
