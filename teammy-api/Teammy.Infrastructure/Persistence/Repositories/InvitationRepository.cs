using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class InvitationRepository(AppDbContext db) : IInvitationRepository
{
    public async Task<Guid> CreateAsync(Guid groupId, Guid inviteeUserId, Guid invitedBy, string? message, DateTime? expiresAt, Guid? topicId, CancellationToken ct)
    {
        var inv = new Invitation
        {
            InvitationId = Guid.NewGuid(),
            GroupId = groupId,
            TopicId = topicId,
            InviteeUserId = inviteeUserId,
            InvitedBy = invitedBy,
            Status = "pending",
            Message = message,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = expiresAt
        };
        db.Invitations.Add(inv);
        await db.SaveChangesAsync(ct);
        return inv.InvitationId;
    }
    public async Task UpdateStatusAsync(Guid invitationId, string newStatus, DateTime? respondedAt, CancellationToken ct)
    {
        var inv = await db.Invitations.FirstOrDefaultAsync(x => x.InvitationId == invitationId, ct)
            ?? throw new NotFoundException("Không tìm thấy lời mời.");
        inv.Status = newStatus;
        inv.RespondedAt = respondedAt;
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<(Guid InvitationId, Guid GroupId, Guid? TopicId)>> ExpirePendingAsync(DateTime utcNow, CancellationToken ct)
    {
        var expired = await db.Invitations
            .Where(i => i.Status == "pending" && i.ExpiresAt.HasValue && i.ExpiresAt <= utcNow)
            .ToListAsync(ct);
        if (expired.Count == 0) return Array.Empty<(Guid, Guid, Guid?)>();

        foreach (var inv in expired)
        {
            inv.Status = "expired";
            inv.RespondedAt = utcNow;
        }

        await db.SaveChangesAsync(ct);
        return expired.Select(i => (i.InvitationId, i.GroupId, (Guid?)i.TopicId)).ToList();
    }

    public async Task ResetPendingAsync(Guid invitationId, DateTime newCreatedAt, DateTime expiresAt, CancellationToken ct)
    {
        var inv = await db.Invitations.FirstOrDefaultAsync(x => x.InvitationId == invitationId, ct)
            ?? throw new NotFoundException("Không tìm thấy lời mời.");
        inv.Status = "pending";
        inv.CreatedAt = newCreatedAt;
        inv.RespondedAt = null;
        inv.ExpiresAt = expiresAt;
        await db.SaveChangesAsync(ct);
    }
    public async Task MarkMentorAwaitingLeaderAsync(Guid invitationId, DateTime respondedAt, CancellationToken ct)
    {
        var inv = await db.Invitations.FirstOrDefaultAsync(x => x.InvitationId == invitationId, ct)
            ?? throw new NotFoundException("Không tìm thấy lời mời.");
        inv.RespondedAt = respondedAt;
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<(Guid InvitationId, Guid GroupId)>> RevokePendingForUserInSemesterAsync(Guid userId, Guid semesterId, Guid? exceptInvitationId, CancellationToken ct)
    {
        var query = from i in db.Invitations
                    join g in db.Groups on i.GroupId equals g.GroupId
                    where i.InviteeUserId == userId
                          && g.SemesterId == semesterId
                          && i.Status == "pending"
                          && (exceptInvitationId == null || i.InvitationId != exceptInvitationId.Value)
                    select i;

        var items = await query.ToListAsync(ct);
        if (items.Count == 0) return Array.Empty<(Guid, Guid)>();

        var now = DateTime.UtcNow;
        foreach (var inv in items)
        {
            inv.Status = "revoked";
            inv.RespondedAt = now;
        }
        await db.SaveChangesAsync(ct);

        return items.Select(i => (i.InvitationId, i.GroupId)).ToList();
    }

    public async Task<IReadOnlyList<(Guid InvitationId, Guid InviteeUserId, Guid GroupId, Guid InvitedBy)>> RejectPendingMentorInvitesForTopicAsync(Guid topicId, Guid exceptInvitationId, Guid groupId, CancellationToken ct)
    {
        var items = await db.Invitations
            .Where(i => i.TopicId == topicId
                && i.InvitationId != exceptInvitationId
                && i.GroupId != groupId
                && i.Status == "pending")
            .ToListAsync(ct);
        if (items.Count == 0) return Array.Empty<(Guid, Guid, Guid, Guid)>();
        var now = DateTime.UtcNow;
        foreach (var inv in items)
        {
            inv.Status = "rejected";
            inv.RespondedAt = now;
        }
        await db.SaveChangesAsync(ct);
        return items
            .Select(i => (i.InvitationId, i.InviteeUserId, i.GroupId, i.InvitedBy))
            .ToList();
    }
}
