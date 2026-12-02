using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Invitations.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class InvitationReadOnlyQueries(AppDbContext db) : IInvitationReadOnlyQueries
{
    public Task<InvitationDetailDto?> GetAsync(Guid invitationId, CancellationToken ct)
        => (from i in db.Invitations.AsNoTracking()
            join g in db.Groups.AsNoTracking() on i.GroupId equals g.GroupId
            join u in db.Users.AsNoTracking() on i.InviteeUserId equals u.UserId
            join t in db.Topics.AsNoTracking() on i.TopicId equals t.TopicId into topicJoin
            from t in topicJoin.DefaultIfEmpty()
            where i.InvitationId == invitationId
            select new InvitationDetailDto(
                i.InvitationId,
                i.InviteeUserId,
                i.InvitedBy,
                i.TopicId != null
                    ? (i.InvitedBy == i.InviteeUserId ? "mentor_request" : "mentor")
                    : "member",
                i.Status,
                i.CreatedAt,
                i.RespondedAt,
                i.ExpiresAt,
                g.GroupId,
                g.SemesterId,
                g.Name,
                u.Email,
                i.TopicId,
                t != null ? t.Title : null,
                i.Message
            )).FirstOrDefaultAsync(ct);

    public Task<IReadOnlyList<InvitationListItemDto>> ListForUserAsync(Guid userId, string? status, Guid? semesterId, Guid? majorId, CancellationToken ct)
    {
        var q = from i in db.Invitations.AsNoTracking()
                join g in db.Groups.AsNoTracking() on i.GroupId equals g.GroupId
                join invBy in db.Users.AsNoTracking() on i.InvitedBy equals invBy.UserId
                join s in db.Semesters.AsNoTracking() on g.SemesterId equals s.SemesterId
                join m in db.Majors.AsNoTracking() on g.MajorId equals m.MajorId into majorJoin
                from m in majorJoin.DefaultIfEmpty()
                join t in db.Topics.AsNoTracking() on i.TopicId equals t.TopicId into topicJoin
                from t in topicJoin.DefaultIfEmpty()
                where i.InviteeUserId == userId
                  && ((status == null || status == "") || i.Status == status)
                  && (!semesterId.HasValue || g.SemesterId == semesterId.Value)
                  && (!majorId.HasValue || g.MajorId == majorId.Value)
                orderby i.CreatedAt descending
                select new InvitationListItemDto(
                    i.InvitationId,
                    i.TopicId != null
                        ? (i.InvitedBy == i.InviteeUserId ? "mentor_request" : "mentor")
                        : "member",
                    i.Status,
                    i.CreatedAt,
                i.ExpiresAt,
                i.InvitedBy,
                invBy.DisplayName,
                g.GroupId,
                g.Name,
                s.SemesterId,
                string.Concat(s.Season ?? "", " ", (s.Year.HasValue ? s.Year.GetValueOrDefault().ToString() : "")),
                g.MajorId,
                m != null ? m.MajorName : null,
                i.TopicId,
                t != null ? t.Title : null,
                i.Message
            );
        return q.ToListAsync(ct).ContinueWith(t => (IReadOnlyList<InvitationListItemDto>)t.Result, ct);
    }

    public Task<(Guid InvitationId, string Status, Guid? TopicId)?> FindAnyAsync(Guid groupId, Guid inviteeUserId, CancellationToken ct)
        => db.Invitations.AsNoTracking()
            .Where(i => i.GroupId == groupId && i.InviteeUserId == inviteeUserId)
            .OrderByDescending(i => i.CreatedAt)
            .Select(i => new ValueTuple<Guid, string, Guid?>(i.InvitationId, i.Status, i.TopicId))
            .FirstOrDefaultAsync(ct)
            .ContinueWith(t => t.Result == default ? (ValueTuple<Guid,string, Guid?>?)null : t.Result, ct);

    public Task<Guid?> GetPendingMentorTopicAsync(Guid groupId, CancellationToken ct)
        => db.Invitations.AsNoTracking()
            .Where(i => i.GroupId == groupId && i.Status == "pending" && i.TopicId != null)
            .OrderByDescending(i => i.CreatedAt)
            .Select(i => (Guid?)i.TopicId)
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<(Guid InvitationId, Guid InviteeUserId, Guid InvitedBy)>> ListPendingMentorInvitesForGroupTopicAsync(
        Guid groupId,
        Guid topicId,
        Guid exceptInvitationId,
        CancellationToken ct)
    {
        var items = await db.Invitations.AsNoTracking()
            .Where(i => i.GroupId == groupId
                        && i.TopicId == topicId
                        && i.InvitationId != exceptInvitationId
                        && i.Status == "pending")
            .Select(i => new ValueTuple<Guid, Guid, Guid>(i.InvitationId, i.InviteeUserId, i.InvitedBy))
            .ToListAsync(ct);
        return items;
    }
}
