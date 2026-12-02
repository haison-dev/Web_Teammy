using Microsoft.EntityFrameworkCore;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ActivityLogRepository(AppDbContext db) : IActivityLogRepository
{
    public async Task<ActivityLogDto> InsertAsync(ActivityLogRecord record, CancellationToken ct)
    {
        var entity = new ActivityLog
        {
            ActivityId = Guid.NewGuid(),
            ActorId = record.ActorId,
            Action = record.Action,
            EntityType = record.EntityType,
            EntityId = record.EntityId,
            GroupId = record.GroupId,
            TargetUserId = record.TargetUserId,
            Message = record.Message,
            Metadata = record.MetadataJson,
            Status = string.IsNullOrWhiteSpace(record.Status) ? "success" : record.Status,
            Platform = record.Platform,
            Severity = record.Severity,
            CreatedAt = DateTime.UtcNow
        };

        db.ActivityLogs.Add(entity);
        await db.SaveChangesAsync(ct);

        return await BuildQueryById(entity.ActivityId)
            .FirstAsync(ct);
    }

    public async Task<IReadOnlyList<ActivityLogDto>> ListAsync(ActivityLogListRequest request, CancellationToken ct)
    {
        var baseQuery = db.ActivityLogs.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(request.EntityType))
            baseQuery = baseQuery.Where(x => x.EntityType == request.EntityType);

        if (!string.IsNullOrWhiteSpace(request.Action))
            baseQuery = baseQuery.Where(x => x.Action == request.Action);

        if (request.GroupId.HasValue)
            baseQuery = baseQuery.Where(x => x.GroupId == request.GroupId);

        if (request.Before.HasValue)
            baseQuery = baseQuery.Where(x => x.CreatedAt < request.Before.Value);

        if (request.StartUtc.HasValue)
            baseQuery = baseQuery.Where(x => x.CreatedAt >= request.StartUtc.Value);

        if (request.EndUtc.HasValue)
            baseQuery = baseQuery.Where(x => x.CreatedAt < request.EndUtc.Value);

        var limit = request.GetEffectiveLimit();

        baseQuery = baseQuery.OrderByDescending(x => x.CreatedAt);

        return await Project(baseQuery)
            .Take(limit)
            .ToListAsync(ct);
    }

    private IQueryable<ActivityLogDto> BuildQueryById(Guid id)
        => Project(db.ActivityLogs.AsNoTracking().Where(log => log.ActivityId == id));

    private IQueryable<ActivityLogDto> Project(IQueryable<ActivityLog> source)
        => from log in source
           join actor in db.Users.AsNoTracking() on log.ActorId equals actor.UserId into actorJoin
           from actor in actorJoin.DefaultIfEmpty()
           join target in db.Users.AsNoTracking() on log.TargetUserId equals target.UserId into targetJoin
           from target in targetJoin.DefaultIfEmpty()
           select new ActivityLogDto(
               log.ActivityId,
               log.GroupId,
               log.EntityType,
               log.EntityId,
               log.Action,
               log.ActorId,
               actor != null ? actor.DisplayName : null,
               actor != null ? actor.Email : null,
               log.TargetUserId,
               target != null ? target.DisplayName : null,
               log.Message,
               log.Metadata,
               log.Status,
               log.Platform,
               log.Severity,
               log.CreatedAt);
}
