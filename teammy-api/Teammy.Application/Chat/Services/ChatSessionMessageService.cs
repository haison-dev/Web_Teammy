using Teammy.Application.Common.Exceptions;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Chat.Services;

public sealed class ChatSessionMessageService(IChatRepository repo, IGroupReadOnlyQueries groupQueries, IGroupChatNotifier notifier) : IChatSessionMessageService
{
    public async Task<IReadOnlyList<ChatMessageDto>> ListMessagesAsync(Guid sessionId, Guid currentUserId, int limit, int offset, CancellationToken ct)
    {
        var info = await repo.GetSessionInfoAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        await EnsureAccessAsync(sessionId, info, currentUserId, ct);
        limit = Math.Clamp(limit, 1, 100);
        offset = Math.Max(0, offset);
        return await repo.ListMessagesAsync(sessionId, limit, offset, ct);
    }

    public async Task<ChatMessageDto> SendMessageAsync(Guid sessionId, Guid currentUserId, SendChatMessageRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Content))
            throw new BadRequestException("Vui lòng nhập nội dung.");

        var info = await repo.GetSessionInfoAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        await EnsureAccessAsync(sessionId, info, currentUserId, ct);

        var message = await repo.AddMessageAsync(sessionId, currentUserId, request.Content.Trim(), request.Type, ct);
        await NotifyAsync(info, sessionId, message, isUpdate: false, ct);
        return message;
    }

    public async Task<ChatMessageDto> SetPinAsync(Guid sessionId, Guid messageId, Guid currentUserId, bool pin, CancellationToken ct)
    {
        var info = await repo.GetSessionInfoAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        await EnsureAccessAsync(sessionId, info, currentUserId, ct);

        var dto = await repo.SetMessagePinAsync(sessionId, messageId, currentUserId, pin, ct);
        await NotifyAsync(info, sessionId, dto, isUpdate: true, ct);
        return dto;
    }

    public async Task<ChatMessageDto> DeleteMessageAsync(Guid sessionId, Guid messageId, Guid currentUserId, CancellationToken ct)
    {
        var info = await repo.GetSessionInfoAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        await EnsureAccessAsync(sessionId, info, currentUserId, ct);

        var meta = await repo.GetMessageMetaAsync(messageId, ct) ?? throw new NotFoundException("Không tìm thấy tin nhắn.");
        if (meta.ChatSessionId != sessionId)
            throw new ConflictException("Tin nhắn không thuộc phiên trò chuyện này.");

        var canDelete = meta.SenderId == currentUserId;
        if (!canDelete && info.Type == "group" && info.GroupId.HasValue)
        {
            canDelete = await groupQueries.IsLeaderAsync(info.GroupId.Value, currentUserId, ct);
        }
        if (!canDelete)
            throw new ForbiddenException("Bạn không thể xóa tin nhắn này.");

        var dto = await repo.MarkMessageDeletedAsync(sessionId, messageId, currentUserId, ct);
        await NotifyAsync(info, sessionId, dto, isUpdate: true, ct);
        return dto;
    }

    public async Task MarkReadAsync(Guid sessionId, Guid currentUserId, Guid? messageId, CancellationToken ct)
    {
        var info = await repo.GetSessionInfoAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        await EnsureAccessAsync(sessionId, info, currentUserId, ct);

        if (messageId.HasValue)
        {
            var meta = await repo.GetMessageMetaAsync(messageId.Value, ct) ?? throw new NotFoundException("Không tìm thấy tin nhắn.");
            if (meta.ChatSessionId != sessionId)
                throw new ConflictException("Tin nhắn không thuộc phiên trò chuyện này.");
        }

        await repo.MarkSessionReadAsync(sessionId, currentUserId, messageId, ct);
    }

    public async Task EnsureCanAccessAsync(Guid sessionId, Guid currentUserId, CancellationToken ct)
    {
        var info = await repo.GetSessionInfoAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        await EnsureAccessAsync(sessionId, info, currentUserId, ct);
    }

    private async Task EnsureAccessAsync(Guid sessionId, (string Type, Guid? GroupId) info, Guid currentUserId, CancellationToken ct)
    {
        if (info.Type == "group")
        {
            // Trò chuyện nhóm mở cho thành viên và mentor, giống API trò chuyện của nhóm.
            if (!info.GroupId.HasValue
                || (!await groupQueries.IsActiveMemberAsync(info.GroupId.Value, currentUserId, ct)
                    && !await groupQueries.IsMentorAsync(info.GroupId.Value, currentUserId, ct)))
                throw new ForbiddenException("Chỉ thành viên hoặc mentor của nhóm mới được tham gia trò chuyện.");
        }
        else if (!await repo.IsParticipantAsync(sessionId, currentUserId, ct))
        {
            throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        }
    }

    private Task NotifyAsync((string Type, Guid? GroupId) info, Guid sessionId, ChatMessageDto message, bool isUpdate, CancellationToken ct)
    {
        if (info.Type == "group" && info.GroupId.HasValue)
        {
            return isUpdate
                ? notifier.NotifyMessageUpdatedAsync(info.GroupId, sessionId, message, ct)
                : notifier.NotifyMessageAsync(info.GroupId.Value, message, ct);
        }

        return isUpdate
            ? notifier.NotifyMessageUpdatedAsync(null, sessionId, message, ct)
            : notifier.NotifySessionAsync(sessionId, message, ct);
    }
}
