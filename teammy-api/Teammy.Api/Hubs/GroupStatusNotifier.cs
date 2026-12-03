using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class GroupStatusNotifier(IHubContext<GroupChatHub> hubContext, AccountConnections connections,
    IGroupAccessQueries access) : IGroupStatusNotifier
{
    public async Task RevokeGroupAccessAsync(Guid groupId, IEnumerable<Guid> userIds, CancellationToken ct)
    {
        var sessionId = await access.GetChatSessionIdAsync(groupId, ct);
        foreach (var userId in userIds.Distinct())
        {
            if (await access.CanViewWorkspaceAsync(groupId, userId, ct))
                continue;
            foreach (var connectionId in connections.ListConnectionIds(userId))
            {
                await hubContext.Groups.RemoveFromGroupAsync(connectionId, GroupChatHub.GetGroupName(groupId), ct);
                if (sessionId is Guid id)
                    await hubContext.Groups.RemoveFromGroupAsync(connectionId, GroupChatHub.GetSessionName(id), ct);
            }
        }
    }

    public Task NotifyGroupStatusAsync(Guid groupId, Guid userId, string status, string action, CancellationToken ct)
        => hubContext.Clients.User(userId.ToString())
            .SendAsync("GroupStatusChanged", new { groupId, status, action }, cancellationToken: ct);
}
