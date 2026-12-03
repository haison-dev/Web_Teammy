using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class ActivityLogNotifier(
    IHubContext<NotificationHub> adminHub,
    IHubContext<GroupChatHub> groupHub) : IActivityLogNotifier
{
    public const string AdminGroupName = "admins";

    public Task NotifyAsync(ActivityLogDto dto, CancellationToken ct)
    {
        var admin = adminHub.Clients.Group(AdminGroupName)
            .SendAsync("ActivityLogCreated", dto, cancellationToken: ct);
        if (dto.GroupId is not Guid groupId)
            return admin;

        // Thành viên nhóm không cần thấy email của người thực hiện.
        var group = groupHub.Clients.Group(GroupChatHub.GetGroupName(groupId))
            .SendAsync("GroupActivityCreated", dto with { ActorEmail = null }, cancellationToken: ct);
        return Task.WhenAll(admin, group);
    }

    public Task NotifyUsersAsync(IReadOnlyCollection<Guid> userIds, ActivityLogDto dto, CancellationToken ct)
        => groupHub.Clients.Users(userIds.Select(id => id.ToString()).ToList())
            .SendAsync("GroupNotification", dto with { ActorEmail = null }, cancellationToken: ct);
}
