using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class AnnouncementNotifier(
    IHubContext<NotificationHub> notificationHub,
    IHubContext<GroupChatHub> workspaceHub,
    ILogger<AnnouncementNotifier> logger) : IAnnouncementNotifier
{
    public async Task NotifyCreatedAsync(AnnouncementDto announcement, IReadOnlyList<AnnouncementRecipient> recipients, CancellationToken ct)
    {
        if (recipients.Count == 0)
            return;

        var userIds = recipients.Select(recipient => recipient.UserId.ToString()).Distinct().ToList();
        try
        {
            await Task.WhenAll(
                notificationHub.Clients.Users(userIds).SendAsync("AnnouncementCreated", announcement, cancellationToken: ct),
                workspaceHub.Clients.Users(userIds).SendAsync("AnnouncementCreated", new { announcement.Id }, cancellationToken: ct));
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không gửi được sự kiện cho thông báo {AnnouncementId} đã lưu.", announcement.Id);
        }
    }
}
