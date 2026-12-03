using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;
using Teammy.Api.Auth;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class AccountConnections : IAccountSessionNotifier, IHubFilter
{
    private readonly ConcurrentDictionary<string, (Guid UserId, HubCallerContext Connection)> connections = new();

    public async Task OnConnectedAsync(HubLifetimeContext context, Func<HubLifetimeContext, Task> next)
    {
        if (!AccountSessionGuard.TryGetIdentity(context.Context.User, out var userId, out var stamp))
        {
            context.Context.Abort();
            return;
        }

        connections[context.Context.ConnectionId] = (userId, context.Context);
        var repository = context.ServiceProvider.GetRequiredService<IUserRepository>();
        var session = await repository.GetSessionAsync(userId, context.Context.ConnectionAborted);
        if (session is null || !session.IsActive || session.MustChangePassword || session.SecurityStamp != stamp)
        {
            connections.TryRemove(context.Context.ConnectionId, out _);
            context.Context.Abort();
            return;
        }
        await next(context);
    }

    public Task OnDisconnectedAsync(HubLifetimeContext context, Exception? exception, Func<HubLifetimeContext, Exception?, Task> next)
    {
        connections.TryRemove(context.Context.ConnectionId, out _);
        return next(context, exception);
    }

    public string[] ListConnectionIds(Guid userId)
        => connections.Where(entry => entry.Value.UserId == userId).Select(entry => entry.Key).ToArray();

    public void Disconnect(Guid userId)
    {
        foreach (var (connectionId, connection) in connections)
        {
            if (connection.UserId == userId && connections.TryRemove(connectionId, out _))
                connection.Connection.Abort();
        }
    }
}
