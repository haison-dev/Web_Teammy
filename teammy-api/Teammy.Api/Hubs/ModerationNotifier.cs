using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Moderation;

namespace Teammy.Api.Hubs;

public sealed class ModerationNotifier(IHubContext<GroupChatHub> hub, ILogger<ModerationNotifier> logger) : IModerationNotifier
{
    public const string GroupName = "moderators";

    public async Task NotifyReportAsync(Guid reportId, CancellationToken ct)
    {
        try
        {
            await hub.Clients.Group(GroupName).SendAsync("ModerationReportCreated", new { reportId }, ct);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "Không phát được thông báo báo cáo {ReportId}.", reportId);
        }
    }
}
