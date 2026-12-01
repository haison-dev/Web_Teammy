using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class GroupChatNotifier(IHubContext<GroupChatHub> hubContext) : IGroupChatNotifier
{
    public Task NotifyMessageAsync(Guid groupId, ChatMessageDto message, CancellationToken ct)
    {
        return hubContext.Clients.Group(GroupChatHub.GetGroupName(groupId))
            .SendAsync("ReceiveMessage", message, cancellationToken: ct);
    }

    public Task NotifySessionAsync(Guid sessionId, ChatMessageDto message, CancellationToken ct)
    {
        return hubContext.Clients.Group(GroupChatHub.GetSessionName(sessionId))
            .SendAsync("ReceiveMessage", message, cancellationToken: ct);
    }

    public Task NotifyMessageUpdatedAsync(Guid? groupId, Guid sessionId, ChatMessageDto message, CancellationToken ct)
    {
        if (groupId.HasValue)
        {
            return hubContext.Clients.Group(GroupChatHub.GetGroupName(groupId.Value))
                .SendAsync("MessageUpdated", message, cancellationToken: ct);
        }

        return hubContext.Clients.Group(GroupChatHub.GetSessionName(sessionId))
            .SendAsync("MessageUpdated", message, cancellationToken: ct);
    }
}
