using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Invitations.Dtos;

namespace Teammy.Api.Hubs;

public sealed class InvitationNotifier(IHubContext<GroupChatHub> hubContext) : IInvitationNotifier
{
    public Task NotifyInvitationCreatedAsync(Guid inviteeUserId, InvitationRealtimeDto dto, CancellationToken ct)
        => hubContext.Clients.User(inviteeUserId.ToString())
            .SendAsync("InvitationCreated", dto, cancellationToken: ct);

    public Task NotifyInvitationStatusAsync(Guid inviteeUserId, Guid invitationId, string status, CancellationToken ct)
        => hubContext.Clients.User(inviteeUserId.ToString())
            .SendAsync("InvitationStatusChanged", new { invitationId, status }, cancellationToken: ct);

    public Task NotifyGroupPendingAsync(Guid groupId, CancellationToken ct)
        => hubContext.Clients.Group(GroupChatHub.GetGroupName(groupId))
            .SendAsync("PendingUpdated", new { groupId }, cancellationToken: ct);

    public Task NotifyApplicationReceivedAsync(Guid leaderUserId, Guid groupId, string? groupName, ApplicationRealtimeDto application, CancellationToken ct)
        => hubContext.Clients.User(leaderUserId.ToString())
            .SendAsync("PendingUpdated", new { groupId, groupName, candidates = new[] { application } }, cancellationToken: ct);
}
