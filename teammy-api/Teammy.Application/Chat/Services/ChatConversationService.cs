using Teammy.Application.Common.Exceptions;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Chat.Services;

public sealed class ChatConversationService(IChatRepository repo, IGroupReadOnlyQueries groupQueries) : IChatConversationService
{
    public Task<IReadOnlyList<ConversationSummaryDto>> ListMyConversationsAsync(Guid currentUserId, CancellationToken ct)
        => repo.ListConversationsAsync(currentUserId, ct);

    public async Task<Guid> CreateDirectConversationAsync(Guid currentUserId, Guid otherUserId, CancellationToken ct)
    {
        if (currentUserId == otherUserId) throw new BadRequestException("Không thể tạo cuộc trò chuyện với chính mình.");
        return await repo.EnsureDirectSessionAsync(currentUserId, otherUserId, ct);
    }

    public async Task SetPinAsync(Guid sessionId, Guid currentUserId, bool pin, CancellationToken ct)
    {
        var info = await repo.GetSessionInfoAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        if (info.Type == "group")
        {
            if (!info.GroupId.HasValue || !await groupQueries.IsActiveMemberAsync(info.GroupId.Value, currentUserId, ct))
                throw new ForbiddenException("Chỉ thành viên mới được thực hiện.");
        }
        else
        {
            if (!await repo.IsParticipantAsync(sessionId, currentUserId, ct))
                throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        }

        await repo.SetSessionPinAsync(sessionId, pin, ct);
    }
}
