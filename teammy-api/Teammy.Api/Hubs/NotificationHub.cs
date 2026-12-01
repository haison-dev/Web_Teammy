using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Teammy.Api.Hubs;

[Authorize]
public sealed class NotificationHub : Hub
{
    public Task JoinAdminFeed()
    {
        if (Context.User?.IsInRole("admin") != true)
            throw new HubException("Chỉ quản trị viên được theo dõi luồng hoạt động.");
        return Groups.AddToGroupAsync(Context.ConnectionId, ActivityLogNotifier.AdminGroupName);
    }
}
