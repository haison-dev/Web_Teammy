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
        if (!await TryUpdatePendingStatusAsync(invitationId, newStatus, respondedAt, ct))
            throw new ConflictException("Lời mời đã được xử lý hoặc đã hết hạn.");
    }

    public async Task<bool> TryUpdatePendingStatusAsync(Guid invitationId, string newStatus, DateTime? respondedAt, CancellationToken ct)
    {
        var pending = db.Invitations.Where(i => i.InvitationId == invitationId && i.Status == "pending");
        if (newStatus == "accepted")
        {
            var now = DateTime.UtcNow;
            pending = pending.Where(i => i.ExpiresAt == null || i.ExpiresAt > now);
        }
        else if (newStatus == "expired")
        {
            pending = pending.Where(i => i.ExpiresAt != null && i.ExpiresAt <= respondedAt);
        }

        return await pending.ExecuteUpdateAsync(update => update
            .SetProperty(i => i.Status, newStatus)
            .SetProperty(i => i.RespondedAt, respondedAt), ct) > 0;
    }

    public async Task<IReadOnlyList<(Guid InvitationId, Guid GroupId, Guid? TopicId)>> ExpirePendingAsync(DateTime utcNow, CancellationToken ct)
    {
        var expired = await db.Invitations
            .Where(i => i.Status == "pending" && i.ExpiresAt != null && i.ExpiresAt <= utcNow)
            .Select(i => new { i.InvitationId, i.GroupId, i.TopicId })
            .ToListAsync(ct);

        var updated = new List<(Guid, Guid, Guid?)>();
        foreach (var inv in expired)
        {
            if (await TryUpdatePendingStatusAsync(inv.InvitationId, "expired", utcNow, ct))
                updated.Add((inv.InvitationId, inv.GroupId, inv.TopicId));
        }

        // Lời mời vào nhóm còn chờ sau hạn tự lập nhóm không nhận được nữa. Lời mời mentor theo hạn của giai đoạn chọn đề tài.
        var today = DateOnly.FromDateTime(utcNow);
        var closedSemesterIds = db.SemesterPolicies.Where(sp => sp.TeamSelfSelectEnd < today).Select(sp => sp.SemesterId);
        var lapsed = await db.Invitations
            .Where(i => i.Status == "pending" && i.TopicId == null && closedSemesterIds.Contains(i.Group.SemesterId))
            .Select(i => new { i.InvitationId, i.GroupId })
            .ToListAsync(ct);
        foreach (var inv in lapsed)
        {
            if (await TryUpdatePendingStatusAsync(inv.InvitationId, "expired", utcNow, ct))
                updated.Add((inv.InvitationId, inv.GroupId, null));
        }
        return updated;
    }

    public async Task ResetPendingAsync(Guid invitationId, string expectedStatus, DateTime newCreatedAt, DateTime expiresAt, CancellationToken ct)
    {
        var affected = await db.Invitations.Where(i => i.InvitationId == invitationId && i.Status == expectedStatus)
            .ExecuteUpdateAsync(update => update
                .SetProperty(i => i.Status, "pending")
                .SetProperty(i => i.CreatedAt, newCreatedAt)
                .SetProperty(i => i.RespondedAt, (DateTime?)null)
                .SetProperty(i => i.ExpiresAt, (DateTime?)expiresAt), ct);
        if (affected == 0)
            throw new ConflictException("Trạng thái lời mời đã thay đổi. Vui lòng tải lại và thử lại.");
    }
    public async Task MarkMentorAwaitingLeaderAsync(Guid invitationId, DateTime respondedAt, CancellationToken ct)
    {
        var affected = await db.Invitations.Where(i => i.InvitationId == invitationId && i.Status == "pending")
            .ExecuteUpdateAsync(update => update.SetProperty(i => i.RespondedAt, respondedAt), ct);
        if (affected == 0)
            throw new ConflictException("Lời mời đã được xử lý.");
    }

    public async Task<IReadOnlyList<(Guid InvitationId, Guid GroupId)>> RevokePendingForUserInSemesterAsync(Guid userId, Guid semesterId, Guid? exceptInvitationId, CancellationToken ct)
    {
        var items = await db.Invitations
            .Where(i => i.InviteeUserId == userId && i.Group.SemesterId == semesterId && i.Status == "pending"
                && (exceptInvitationId == null || i.InvitationId != exceptInvitationId))
            .Select(i => new { i.InvitationId, i.GroupId })
            .ToListAsync(ct);

        var updated = new List<(Guid, Guid)>();
        var now = DateTime.UtcNow;
        foreach (var inv in items)
        {
            if (await TryUpdatePendingStatusAsync(inv.InvitationId, "revoked", now, ct))
                updated.Add((inv.InvitationId, inv.GroupId));
        }
        return updated;
    }

    public async Task<IReadOnlyList<(Guid InvitationId, Guid InviteeUserId, Guid GroupId, Guid InvitedBy)>> RejectPendingMentorInvitesForTopicAsync(Guid topicId, Guid exceptInvitationId, Guid groupId, CancellationToken ct)
    {
        var items = await db.Invitations
            .Where(i => i.TopicId == topicId && i.InvitationId != exceptInvitationId && i.GroupId != groupId && i.Status == "pending")
            .Select(i => new { i.InvitationId, i.InviteeUserId, i.GroupId, i.InvitedBy })
            .ToListAsync(ct);

        var updated = new List<(Guid, Guid, Guid, Guid)>();
        var now = DateTime.UtcNow;
        foreach (var inv in items)
        {
            if (await TryUpdatePendingStatusAsync(inv.InvitationId, "rejected", now, ct))
                updated.Add((inv.InvitationId, inv.InviteeUserId, inv.GroupId, inv.InvitedBy));
        }
        return updated;
    }
}
