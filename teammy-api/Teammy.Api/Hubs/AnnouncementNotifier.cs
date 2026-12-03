using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Hubs;

public sealed class AnnouncementNotifier(IHubContext<NotificationHub> hubContext) : IAnnouncementNotifier
{
    public Task NotifyCreatedAsync(AnnouncementDto announcement, IReadOnlyList<AnnouncementRecipient> recipients, CancellationToken ct)
    {
        if (recipients.Count == 0)
            return Task.CompletedTask;

        // Một lần gửi cho cả danh sách thay vì mỗi người một lần.
        var userIds = recipients.Select(recipient => recipient.UserId.ToString()).Distinct().ToList();
        return hubContext.Clients.Users(userIds)
            .SendAsync("AnnouncementCreated", announcement, cancellationToken: ct);
    }
}
