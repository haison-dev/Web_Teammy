using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class GroupStatusNotifier(IHubContext<GroupChatHub> hubContext) : IGroupStatusNotifier
{
    public Task NotifyGroupStatusAsync(Guid groupId, Guid userId, string status, string action, CancellationToken ct)
        => hubContext.Clients.User(userId.ToString())
            .SendAsync("GroupStatusChanged", new { groupId, status, action }, cancellationToken: ct);
}
