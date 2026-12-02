namespace Teammy.Infrastructure.Persistence.Models;

public partial class ChatSession
{
    public Guid ChatSessionId { get; set; }

    public string Type { get; set; } = null!;

    public Guid? GroupId { get; set; }

    public Guid? ParticipantA { get; set; }

    public Guid? ParticipantB { get; set; }

    public int Members { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public string? LastMessage { get; set; }

    public bool IsPinned { get; set; }

    public DateTime? PinnedAt { get; set; }

    public virtual Group? Group { get; set; }

    public virtual ICollection<Message> Messages { get; set; } = new List<Message>();

    public virtual ICollection<ChatSessionParticipant> ChatSessionParticipants { get; set; } = new List<ChatSessionParticipant>();
}
