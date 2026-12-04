using Microsoft.EntityFrameworkCore;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ActivityInboxRepository(AppDbContext db) : IActivityInboxRepository
{
    public async Task AddAsync(Guid activityId, IReadOnlyCollection<Guid> userIds, CancellationToken ct)
    {
        db.AddRange(userIds.Distinct().Select(id => new ActivityRecipient { ActivityId = activityId, UserId = id }));
        await db.SaveChangesAsync(ct);
    }

    public async Task<ActivityInboxPage> ListAsync(Guid userId, CancellationToken ct)
    {
        var query = db.Set<ActivityRecipient>().AsNoTracking().Where(r => r.UserId == userId);
        var unreadCount = await query.CountAsync(r => r.ReadAt == null, ct);
        var items = await query.OrderByDescending(r => r.Activity.CreatedAt).ThenBy(r => r.ActivityId).Take(50)
            .Select(r => new ActivityInboxItem(r.ActivityId, r.Activity.GroupId, r.Activity.Action, r.Activity.Message,
                r.Activity.Actor == null ? null : r.Activity.Actor.DisplayName,
                r.Activity.TargetUser == null ? null : r.Activity.TargetUser.DisplayName,
                r.Activity.CreatedAt, r.ReadAt != null)).ToListAsync(ct);
        return new ActivityInboxPage(items, unreadCount);
    }

    public async Task MarkReadAsync(Guid userId, IReadOnlyCollection<Guid> activityIds, CancellationToken ct)
    {
        if (activityIds.Count == 0)
            return;
        var now = DateTime.UtcNow;
        await db.Set<ActivityRecipient>().Where(r => r.UserId == userId && r.ReadAt == null && activityIds.Contains(r.ActivityId))
            .ExecuteUpdateAsync(update => update.SetProperty(r => r.ReadAt, now), ct);
    }
}
