using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Teammy.Api.Common;
using Teammy.Application.Authorization.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Hubs;

[Authorize]
public sealed class NotificationHub(IPermissionService permissions) : Hub
{
    public async Task JoinAdminFeed()
    {
        var userId = Context.User.GetUserIdOrNull()
            ?? throw new HubException("Phiên đăng nhập không hợp lệ.");
        if (!await permissions.HasAsync(userId, Permissions.System.AuditLogs, Context.ConnectionAborted))
            throw new HubException("Bạn không có quyền theo dõi luồng hoạt động.");
        await Groups.AddToGroupAsync(Context.ConnectionId, ActivityLogNotifier.AdminGroupName);
    }
}
