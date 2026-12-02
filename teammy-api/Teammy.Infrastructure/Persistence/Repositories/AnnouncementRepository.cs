using Microsoft.EntityFrameworkCore;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class AnnouncementRepository(AppDbContext db) : IAnnouncementRepository
{
    public async Task<AnnouncementDto> CreateAsync(CreateAnnouncementCommand command, CancellationToken ct)
    {
        var entity = new Announcement
        {
            AnnouncementId = Guid.NewGuid(),
            SemesterId = command.SemesterId,
            Scope = command.Scope,
            TargetRole = command.TargetRole,
            TargetGroupIds = command.TargetGroupIds?.ToArray(),
            TargetUserIds = command.TargetUserIds?.ToArray(),
            Title = command.Title,
            Content = command.Content,
            Pinned = command.Pinned,
            PublishAt = command.PublishAt,
            ExpireAt = command.ExpireAt,
            CreatedBy = command.CreatedBy
        };

        await db.Announcements.AddAsync(entity, ct);
        await db.SaveChangesAsync(ct);

        var creatorName = await db.Users.AsNoTracking()
            .Where(u => u.UserId == command.CreatedBy)
            .Select(u => u.DisplayName ?? u.Email ?? string.Empty)
            .FirstOrDefaultAsync(ct) ?? string.Empty;

        return new AnnouncementDto(
            entity.AnnouncementId,
            entity.SemesterId,
            entity.Scope,
            entity.TargetRole,
            entity.TargetGroupIds,
            entity.TargetUserIds,
            entity.Title,
            entity.Content,
            entity.Pinned,
            entity.PublishAt,
            entity.ExpireAt,
            entity.CreatedBy,
            creatorName);
    }
}
