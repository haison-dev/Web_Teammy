using Teammy.Application.Common.Exceptions;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Chat.Services;

public sealed class ChatConversationService(IChatRepository repo, IChatSessionMessageService sessions) : IChatConversationService
{
    public Task<IReadOnlyList<ConversationSummaryDto>> ListMyConversationsAsync(Guid currentUserId, CancellationToken ct)
        => repo.ListConversationsAsync(currentUserId, ct);

    public async Task<Guid> CreateDirectConversationAsync(Guid currentUserId, Guid otherUserId, CancellationToken ct)
    {
        if (otherUserId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp userId.");
        if (currentUserId == otherUserId)
            throw new BadRequestException("Không thể tạo cuộc trò chuyện với chính mình.");
        return await repo.EnsureDirectSessionAsync(currentUserId, otherUserId, ct);
    }

    public async Task SetPinAsync(Guid sessionId, Guid currentUserId, bool pin, CancellationToken ct)
    {
        await sessions.EnsureCanAccessAsync(sessionId, currentUserId, ct);
        await repo.SetSessionPinAsync(sessionId, pin, ct);
    }
}
