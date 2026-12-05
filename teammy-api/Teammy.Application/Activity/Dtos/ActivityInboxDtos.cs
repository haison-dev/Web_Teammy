namespace Teammy.Application.Activity.Dtos;

public sealed record ActivityInboxItem(Guid ActivityId, Guid? GroupId, string Action, string? Message,
    string? ActorDisplayName, string? TargetDisplayName, DateTime CreatedAt, bool IsRead);
public sealed record ActivityInboxPage(IReadOnlyList<ActivityInboxItem> Items, int UnreadCount);
public sealed record MarkActivityReadRequest(IReadOnlyCollection<Guid>? ActivityIds);
