using Teammy.Application.Common.Exceptions;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Chat.Services;

public sealed class GroupChatService(IChatRepository chatRepository, IGroupReadOnlyQueries groupQueries, IGroupChatNotifier notifier) : IGroupChatService
{
    public async Task<IReadOnlyList<ChatMessageDto>> ListMessagesAsync(Guid groupId, Guid currentUserId, int limit, int offset, CancellationToken ct)
    {
        if (!await IsMemberOrMentorAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ thành viên mới được thực hiện.");

        var sessionId = await EnsureSessionAndSyncMembersAsync(groupId, ct);
        limit = Math.Clamp(limit, 1, 100);
        offset = Math.Max(0, offset);
        return await chatRepository.ListMessagesAsync(sessionId, limit, offset, ct);
    }

    public async Task<ChatMessageDto> SendMessageAsync(Guid groupId, Guid currentUserId, SendChatMessageRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Content))
            throw new BadRequestException("Vui lòng nhập nội dung.");

        if (!await IsMemberOrMentorAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ thành viên mới được thực hiện.");

        var sessionId = await EnsureSessionAndSyncMembersAsync(groupId, ct);
        var message = await chatRepository.AddMessageAsync(sessionId, currentUserId, request.Content.Trim(), request.Type, ct);
        await notifier.NotifyMessageAsync(groupId, message, ct);
        return message;
    }

    private async Task<Guid> EnsureSessionAndSyncMembersAsync(Guid groupId, CancellationToken ct)
    {
        var sessionId = await chatRepository.EnsureGroupSessionAsync(groupId, ct);
        var (_, activeCount) = await groupQueries.GetGroupCapacityAsync(groupId, ct);
        var hasMentor = await groupQueries.GetMentorAsync(groupId, ct) is not null;
        await chatRepository.UpdateMembersCountAsync(sessionId, hasMentor ? activeCount + 1 : activeCount, ct);
        return sessionId;
    }

    private async Task<bool> IsMemberOrMentorAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (await groupQueries.IsActiveMemberAsync(groupId, userId, ct))
            return true;
        return await groupQueries.IsMentorAsync(groupId, userId, ct);
    }
}
