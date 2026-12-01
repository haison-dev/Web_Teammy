using Teammy.Application.Chat.Dtos;

namespace Teammy.Application.Chat.Services;

public interface IChatConversationService
{
    Task<IReadOnlyList<ConversationSummaryDto>> ListMyConversationsAsync(Guid currentUserId, CancellationToken ct);
    Task<Guid> CreateDirectConversationAsync(Guid currentUserId, Guid otherUserId, CancellationToken ct);
    Task SetPinAsync(Guid sessionId, Guid currentUserId, bool pin, CancellationToken ct);
}
