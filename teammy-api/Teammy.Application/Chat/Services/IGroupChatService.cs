using Teammy.Application.Chat.Dtos;

namespace Teammy.Application.Chat.Services;

public interface IGroupChatService
{
    Task<IReadOnlyList<ChatMessageDto>> ListMessagesAsync(Guid groupId, Guid currentUserId, int limit, int offset, CancellationToken ct);
    Task<ChatMessageDto> SendMessageAsync(Guid groupId, Guid currentUserId, SendChatMessageRequest request, CancellationToken ct);

    /// <summary>Báo lỗi 403 nếu người dùng không được theo dõi trò chuyện của nhóm.</summary>
    Task EnsureCanAccessAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
}
