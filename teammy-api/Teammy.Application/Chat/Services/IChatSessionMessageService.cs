using Teammy.Application.Chat.Dtos;

namespace Teammy.Application.Chat.Services;

public interface IChatSessionMessageService
{
    Task<IReadOnlyList<ChatMessageDto>> ListMessagesAsync(Guid sessionId, Guid currentUserId, int limit, int offset, CancellationToken ct);
    Task<ChatMessageDto> SendMessageAsync(Guid sessionId, Guid currentUserId, SendChatMessageRequest request, CancellationToken ct);
    Task<ChatMessageDto> SetPinAsync(Guid sessionId, Guid messageId, Guid currentUserId, bool pin, CancellationToken ct);
    Task<ChatMessageDto> DeleteMessageAsync(Guid sessionId, Guid messageId, Guid currentUserId, CancellationToken ct);
    Task MarkReadAsync(Guid sessionId, Guid currentUserId, Guid? messageId, CancellationToken ct);

    /// <summary>Báo lỗi 404 hoặc 403 nếu người dùng không thuộc phiên trò chuyện.</summary>
    Task EnsureCanAccessAsync(Guid sessionId, Guid currentUserId, CancellationToken ct);
}
