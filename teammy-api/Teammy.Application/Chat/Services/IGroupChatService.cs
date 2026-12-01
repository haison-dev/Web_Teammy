using Teammy.Application.Chat.Dtos;

namespace Teammy.Application.Chat.Services;

public interface IGroupChatService
{
    Task<IReadOnlyList<ChatMessageDto>> ListMessagesAsync(Guid groupId, Guid currentUserId, int limit, int offset, CancellationToken ct);
    Task<ChatMessageDto> SendMessageAsync(Guid groupId, Guid currentUserId, SendChatMessageRequest request, CancellationToken ct);
}
