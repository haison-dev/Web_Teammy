using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Feedback.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupFeedbackReadOnlyQueries(AppDbContext db) : IGroupFeedbackReadOnlyQueries
{
    public async Task<IReadOnlyList<GroupFeedbackDto>> ListForGroupAsync(Guid groupId, string? status, int skip, int take, CancellationToken ct)
    {
        var query = from f in db.GroupFeedbacks.AsNoTracking()
                    join mentor in db.Users.AsNoTracking() on f.MentorId equals mentor.UserId
                    where f.GroupId == groupId
                    orderby f.CreatedAt descending
                    select new { f, mentor };

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(x => x.f.Status == status);

        var items = await query
            .Select(x => BuildDto(x.f, x.mentor))
            .Skip(skip)
            .Take(take)
            .ToListAsync(ct);
        return items;
    }

    public Task<int> CountForGroupAsync(Guid groupId, string? status, CancellationToken ct)
    {
        var query = db.GroupFeedbacks.AsNoTracking().Where(f => f.GroupId == groupId);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(f => f.Status == status);
        return query.CountAsync(ct);
    }

    public Task<GroupFeedbackDto?> GetAsync(Guid feedbackId, CancellationToken ct)
    {
        var query = from f in db.GroupFeedbacks.AsNoTracking()
                    join mentor in db.Users.AsNoTracking() on f.MentorId equals mentor.UserId
                    where f.FeedbackId == feedbackId
                    select BuildDto(f, mentor);

        return query.FirstOrDefaultAsync(ct);
    }

    private static GroupFeedbackDto BuildDto(GroupFeedback f, User mentor)
        => new(
            f.FeedbackId,
            f.GroupId,
            f.MentorId,
            mentor.DisplayName,
            mentor.Email,
            mentor.AvatarUrl,
            f.Category,
            f.Summary,
            f.Details,
            f.Rating,
            f.Blockers,
            f.NextSteps,
            f.Status,
            f.AcknowledgedNote,
            f.CreatedAt,
            f.UpdatedAt,
            f.AcknowledgedAt);
}
