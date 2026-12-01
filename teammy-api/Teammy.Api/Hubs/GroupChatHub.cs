using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace Teammy.Api.Hubs;

[Authorize]
public sealed class GroupChatHub(IChatPresenceTracker presenceTracker, ILogger<GroupChatHub> logger) : Hub
{
    public override async Task OnConnectedAsync()
    {
        try
        {
            logger.LogInformation("✅ OnConnectedAsync: ConnectionId={ConnectionId}, User={User}", 
                Context.ConnectionId, Context.User?.Identity?.Name ?? "Anonymous");
            await base.OnConnectedAsync();
            
            var user = GetUserInfo();
            if (user != null)
            {
                logger.LogInformation("🟢 Phát sự kiện UserOnline: UserId={UserId}, DisplayName={DisplayName}", 
                    user.Value.UserId, user.Value.DisplayName);
                await Clients.All.SendAsync("UserOnline", new 
                { 
                    userId = user.Value.UserId, 
                    displayName = user.Value.DisplayName 
                });
            }
            
            logger.LogInformation("✅ OnConnectedAsync hoàn tất cho {ConnectionId}", Context.ConnectionId);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "❌ OnConnectedAsync thất bại: {Message}", ex.Message);
            throw;
        }
    }

    public async Task JoinGroup(string groupId)
    {
        try
        {
            logger.LogInformation("📍 Gọi JoinGroup: groupId={GroupId}, connectionId={ConnectionId}", groupId, Context.ConnectionId);
            if (Guid.TryParse(groupId, out var gid))
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, GetGroupName(gid));
                var user = GetUserInfo();
                logger.LogInformation("✅ JoinGroup: người dùng {UserId} đã vào nhóm {GroupId}", user?.UserId, gid);
                await Clients.Group(GetGroupName(gid))
                    .SendAsync("PresenceChanged", new { groupId = gid, user?.UserId, user?.DisplayName, status = "joined" });
            }
            else
            {
                logger.LogWarning("⚠️ JoinGroup: groupId sai định dạng: {GroupId}", groupId);
            }
        }  
        catch (Exception ex)
        {
            logger.LogError(ex, "❌ JoinGroup thất bại: {Message}", ex.Message);
            throw;
        }
    }

    public async Task LeaveGroup(string groupId)
    {
        if (Guid.TryParse(groupId, out var gid))
        {
            var user = GetUserInfo();
            await Clients.Group(GetGroupName(gid))
                .SendAsync("PresenceChanged", new { groupId = gid, user?.UserId, user?.DisplayName, status = "left" });
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetGroupName(gid));
        }
    }

    public async Task JoinSession(string sessionId)
    {
        try
        {
            logger.LogInformation("📍 Gọi JoinSession: sessionId={SessionId}, connectionId={ConnectionId}", sessionId, Context.ConnectionId);
            
            if (!Guid.TryParse(sessionId, out var sid))
            {
                logger.LogWarning("⚠️ JoinSession: sessionId sai định dạng: {SessionId}", sessionId);
                return;
            }
            
            var user = GetUserInfo();
            if (user is null)
            {
                logger.LogWarning("⚠️ JoinSession: không tìm thấy thông tin người dùng của connectionId={ConnectionId}", Context.ConnectionId);
                return;
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, GetSessionName(sid));
            var snapshot = presenceTracker.AddSessionConnection(sid, user.Value.UserId, user.Value.DisplayName, Context.ConnectionId);

            logger.LogInformation("✅ JoinSession: người dùng {UserId} ({DisplayName}) đã vào phiên {SessionId}, danh sách hiện có {Count} người", 
                user.Value.UserId, user.Value.DisplayName, sid, snapshot.Count);

            await Clients.Caller.SendAsync("SessionPresenceSnapshot", new { sessionId = sid, users = snapshot });
            await Clients.GroupExcept(GetSessionName(sid), new[] { Context.ConnectionId })
                .SendAsync("SessionPresenceChanged", new { sessionId = sid, userId = user.Value.UserId, displayName = user.Value.DisplayName, status = "joined" });
            
            logger.LogInformation("✅ JoinSession: đã gửi sự kiện thành công");
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "❌ JoinSession thất bại: {Message}", ex.Message);
            throw;
        }
    }

    public async Task LeaveSession(string sessionId)
    {
        try
        {
            logger.LogInformation("📍 Gọi LeaveSession: sessionId={SessionId}, connectionId={ConnectionId}", sessionId, Context.ConnectionId);
            
            if (!Guid.TryParse(sessionId, out var sid)) return;
            var user = GetUserInfo();
            if (user is null) return;

            if (presenceTracker.TryRemoveSessionConnection(sid, user.Value.UserId, Context.ConnectionId, out var displayName, out var userRemoved) && userRemoved)
            {
                logger.LogInformation("✅ LeaveSession: người dùng {UserId} đã rời phiên {SessionId}", user.Value.UserId, sid);
                await Clients.Group(GetSessionName(sid))
                    .SendAsync("SessionPresenceChanged", new { sessionId = sid, userId = user.Value.UserId, displayName, status = "left" });
            }

            await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetSessionName(sid));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "❌ LeaveSession thất bại: {Message}", ex.Message);
            throw;
        }
    }

    public async Task TypingSession(string sessionId, bool isTyping)
    {
        if (!Guid.TryParse(sessionId, out var sid)) return;
        var user = GetUserInfo();
        await Clients.Group(GetSessionName(sid))
            .SendAsync("TypingSession", new { sessionId = sid, user?.UserId, user?.DisplayName, isTyping });
    }

    internal static string GetGroupName(Guid groupId) => $"group:{groupId}";
    internal static string GetSessionName(Guid sessionId) => $"session:{sessionId}";

    private (Guid UserId, string? DisplayName)? GetUserInfo()
    {
        var sub = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier) ?? Context.User?.FindFirstValue("sub");
        if (!Guid.TryParse(sub, out var userId)) return null;
        var displayName = Context.User?.FindFirstValue("name") ?? Context.User?.Identity?.Name;
        return (userId, displayName);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        try
        {
            logger.LogInformation("🔴 OnDisconnectedAsync: ConnectionId={ConnectionId}, Exception={Exception}", 
                Context.ConnectionId, exception?.Message ?? "None");
            
            var user = GetUserInfo();
            if (user != null)
            {
                logger.LogInformation("🔴 Phát sự kiện UserOffline: UserId={UserId}, DisplayName={DisplayName}", 
                    user.Value.UserId, user.Value.DisplayName);
                await Clients.All.SendAsync("UserOffline", new 
                { 
                    userId = user.Value.UserId, 
                    displayName = user.Value.DisplayName 
                });
            }
            
            var removals = presenceTracker.RemoveConnection(Context.ConnectionId);
            logger.LogInformation("✅ OnDisconnectedAsync: đã gỡ {Count} kết nối phiên", removals.Count);
            
            foreach (var (sessionId, userId, displayName) in removals)
            {
                await Clients.Group(GetSessionName(sessionId))
                    .SendAsync("SessionPresenceChanged", new { sessionId, userId, displayName, status = "left" });
            }

            await base.OnDisconnectedAsync(exception);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "❌ OnDisconnectedAsync thất bại: {Message}", ex.Message);
            throw;
        }
    }
}
