using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class PermissionsNotifier(IHubContext<GroupChatHub> hub) : IPermissionsNotifier
{
    public Task PermissionsChangedAsync(CancellationToken ct)
        => hub.Clients.All.SendAsync("PermissionsChanged", cancellationToken: ct);
}
