using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Feedback.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupFeedbackRepository(AppDbContext db) : IGroupFeedbackRepository
{
    public async Task<Guid> CreateAsync(GroupFeedbackCreateModel model, CancellationToken ct)
    {
        var entity = new GroupFeedback
        {
            GroupId = model.GroupId,
            SemesterId = model.SemesterId,
            MentorId = model.MentorId,
            Category = model.Category,
            Summary = model.Summary,
            Details = model.Details,
            Rating = model.Rating,
            Blockers = model.Blockers,
            NextSteps = model.NextSteps,
            Status = "submitted",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.GroupFeedbacks.Add(entity);
        await db.SaveChangesAsync(ct);
        return entity.FeedbackId;
    }

    public async Task UpdateAsync(Guid feedbackId, GroupFeedbackUpdateModel model, CancellationToken ct)
    {
        var entity = await db.GroupFeedbacks.FirstOrDefaultAsync(f => f.FeedbackId == feedbackId, ct)
            ?? throw new NotFoundException("Không tìm thấy phản hồi.");

        if (model.Category is not null) entity.Category = NormalizeOptional(model.Category);
        if (model.Summary is not null) entity.Summary = model.Summary;
        if (model.Details is not null) entity.Details = NormalizeOptional(model.Details);
        if (model.Rating.HasValue) entity.Rating = model.Rating;
        if (model.Blockers is not null) entity.Blockers = NormalizeOptional(model.Blockers);
        if (model.NextSteps is not null) entity.NextSteps = NormalizeOptional(model.NextSteps);

        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task UpdateStatusAsync(Guid feedbackId, string status, Guid? acknowledgedByUserId, string? note, CancellationToken ct)
    {
        var entity = await db.GroupFeedbacks.FirstOrDefaultAsync(f => f.FeedbackId == feedbackId, ct)
            ?? throw new NotFoundException("Không tìm thấy phản hồi.");

        entity.Status = status;
        entity.AcknowledgedBy = acknowledgedByUserId;
        entity.AcknowledgedNote = note;
        entity.AcknowledgedAt = acknowledgedByUserId.HasValue ? DateTime.UtcNow : null;
        entity.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid feedbackId, CancellationToken ct)
    {
        var entity = await db.GroupFeedbacks.FirstOrDefaultAsync(f => f.FeedbackId == feedbackId, ct)
            ?? throw new NotFoundException("Không tìm thấy phản hồi.");
        db.GroupFeedbacks.Remove(entity);
        await db.SaveChangesAsync(ct);
    }

    private static string? NormalizeOptional(string value)
    {
        var trimmed = value.Trim();
        return string.IsNullOrWhiteSpace(trimmed) ? null : trimmed;
    }
}
