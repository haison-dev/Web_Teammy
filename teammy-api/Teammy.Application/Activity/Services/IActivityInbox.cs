namespace Teammy.Application.Activity.Services;

public sealed record ActivityInboxItem(Guid ActivityId, Guid? GroupId, string Action, string? Message,
    string? ActorDisplayName, string? TargetDisplayName, DateTime CreatedAt, bool IsRead);
public sealed record ActivityInboxPage(IReadOnlyList<ActivityInboxItem> Items, int UnreadCount);

public interface IActivityInbox
{
    Task AddAsync(Guid activityId, IReadOnlyCollection<Guid> userIds, CancellationToken ct);
    Task<ActivityInboxPage> ListAsync(Guid userId, CancellationToken ct);
    Task MarkReadAsync(Guid userId, IReadOnlyCollection<Guid> activityIds, CancellationToken ct);
}
