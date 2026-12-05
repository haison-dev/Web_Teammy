using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class WorkspaceNotifier(IHubContext<GroupChatHub> hubContext) : IWorkspaceNotifier
{
    public Task NotifyChangedAsync(WorkspaceChangeDto change, CancellationToken ct)
        => hubContext.Clients.Group(GroupChatHub.GetGroupName(change.GroupId))
            .SendAsync("WorkspaceChanged", change, cancellationToken: ct);
}

public sealed class ForumNotifier(IHubContext<GroupChatHub> hubContext) : IForumNotifier
{
    public Task NotifyChangedAsync(ForumChangeDto change, CancellationToken ct)
        => hubContext.Clients.Group(GroupChatHub.ForumGroupName)
            .SendAsync("ForumChanged", change, cancellationToken: ct);
}
