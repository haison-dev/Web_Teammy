using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Teammy.Api.Common;
using Teammy.Application.Chat.Services;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Api.Hubs;

[Authorize]
public sealed class GroupChatHub(
    IChatPresenceTracker presenceTracker,
    IGroupChatService groupChat,
    IChatSessionMessageService sessionChat,
    ILogger<GroupChatHub> logger) : Hub
{
    public override async Task OnConnectedAsync()
    {
        await base.OnConnectedAsync();
        var user = CurrentUser;
        logger.LogInformation("Kết nối trò chuyện mới: ConnectionId={ConnectionId}, UserId={UserId}", Context.ConnectionId, user.UserId);
        await Clients.All.SendAsync("UserOnline", new { userId = user.UserId, displayName = user.DisplayName });
    }

    public async Task JoinGroup(string groupId)
    {
        var gid = ParseId(groupId, "groupId");
        var user = CurrentUser;
        await groupChat.EnsureCanAccessAsync(gid, user.UserId, Context.ConnectionAborted);

        await Groups.AddToGroupAsync(Context.ConnectionId, GetGroupName(gid));
        await Clients.Group(GetGroupName(gid))
            .SendAsync("PresenceChanged", new { groupId = gid, user.UserId, user.DisplayName, status = "joined" });
    }

    public async Task LeaveGroup(string groupId)
    {
        var gid = ParseId(groupId, "groupId");
        var user = CurrentUser;
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetGroupName(gid));
        await Clients.Group(GetGroupName(gid))
            .SendAsync("PresenceChanged", new { groupId = gid, user.UserId, user.DisplayName, status = "left" });
    }

    public async Task JoinSession(string sessionId)
    {
        var sid = ParseId(sessionId, "sessionId");
        var user = CurrentUser;
        await sessionChat.EnsureCanAccessAsync(sid, user.UserId, Context.ConnectionAborted);

        await Groups.AddToGroupAsync(Context.ConnectionId, GetSessionName(sid));
        var snapshot = presenceTracker.AddSessionConnection(sid, user.UserId, user.DisplayName, Context.ConnectionId);

        await Clients.Caller.SendAsync("SessionPresenceSnapshot", new { sessionId = sid, users = snapshot });
        await Clients.GroupExcept(GetSessionName(sid), [Context.ConnectionId])
            .SendAsync("SessionPresenceChanged", new { sessionId = sid, userId = user.UserId, displayName = user.DisplayName, status = "joined" });
    }

    public async Task LeaveSession(string sessionId)
    {
        var sid = ParseId(sessionId, "sessionId");
        var user = CurrentUser;

        if (presenceTracker.TryRemoveSessionConnection(sid, user.UserId, Context.ConnectionId, out var displayName, out var userRemoved) && userRemoved)
        {
            await Clients.Group(GetSessionName(sid))
                .SendAsync("SessionPresenceChanged", new { sessionId = sid, userId = user.UserId, displayName, status = "left" });
        }

        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetSessionName(sid));
    }

    public async Task TypingSession(string sessionId, bool isTyping)
    {
        var sid = ParseId(sessionId, "sessionId");
        var user = CurrentUser;
        await sessionChat.EnsureCanAccessAsync(sid, user.UserId, Context.ConnectionAborted);

        await Clients.Group(GetSessionName(sid))
            .SendAsync("TypingSession", new { sessionId = sid, user.UserId, user.DisplayName, isTyping });
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var userId = Context.User.GetUserIdOrNull();
        if (userId.HasValue)
        {
            await Clients.All.SendAsync("UserOffline", new { userId, displayName = Context.User.GetDisplayName() });
        }

        foreach (var (sessionId, removedUserId, displayName) in presenceTracker.RemoveConnection(Context.ConnectionId))
        {
            await Clients.Group(GetSessionName(sessionId))
                .SendAsync("SessionPresenceChanged", new { sessionId, userId = removedUserId, displayName, status = "left" });
        }

        await base.OnDisconnectedAsync(exception);
    }

    internal static string GetGroupName(Guid groupId) => $"group:{groupId}";
    internal static string GetSessionName(Guid sessionId) => $"session:{sessionId}";

    private (Guid UserId, string? DisplayName) CurrentUser
        => (Context.User.GetUserIdOrNull() ?? throw new UnauthenticatedException("Phiên đăng nhập không hợp lệ."),
            Context.User.GetDisplayName());

    private static Guid ParseId(string value, string name)
        => Guid.TryParse(value, out var id) ? id : throw new BadRequestException($"{name} không hợp lệ.");
}
