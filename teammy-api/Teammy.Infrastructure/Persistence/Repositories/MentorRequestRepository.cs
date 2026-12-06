using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.MentorRequests.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MentorRequestRepository(AppDbContext db) : IMentorRequestRepository
{
    public async Task<Guid> CreateAsync(MentorRequestCreateModel model, CancellationToken ct)
    {
        var entity = new MentorRequest
        {
            RequestId = Guid.NewGuid(),
            GroupId = model.GroupId,
            MentorId = model.MentorId,
            Title = model.Title,
            Description = model.Description,
            DueAt = model.DueAt,
            Status = "open",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        db.MentorRequests.Add(entity);
        await db.SaveChangesAsync(ct);
        return entity.RequestId;
    }

    public async Task<bool> TrySetStatusAsync(Guid requestId, string expectedStatus, DateTime expectedUpdatedAt, string status, CancellationToken ct)
    {
        var updatedAt = DateTime.UtcNow;
        if (updatedAt <= expectedUpdatedAt)
            updatedAt = expectedUpdatedAt.AddTicks(1);

        var rows = await db.MentorRequests
            .Where(r => r.RequestId == requestId && r.Status == expectedStatus && r.UpdatedAt == expectedUpdatedAt)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.Status, status).SetProperty(r => r.UpdatedAt, updatedAt), ct);
        return rows > 0;
    }

    public async Task<Guid> AddSubmissionAsync(Guid requestId, Guid submittedBy, string? note, string? linkUrl,
        IReadOnlyList<StoredRequestFile> files, CancellationToken ct)
    {
        var version = (await db.RequestSubmissions.Where(s => s.RequestId == requestId).MaxAsync(s => (int?)s.Version, ct) ?? 0) + 1;
        var now = DateTime.UtcNow;
        var entity = new RequestSubmission
        {
            SubmissionId = Guid.NewGuid(),
            RequestId = requestId,
            Version = version,
            SubmittedBy = submittedBy,
            Note = note,
            LinkUrl = linkUrl,
            SubmittedAt = now,
            Files = files.Select(f => new RequestSubmissionFile
            {
                FileId = Guid.NewGuid(), StorageKey = f.StorageKey, FileName = f.FileName,
                ContentType = f.ContentType, FileSize = f.FileSize, CreatedAt = now
            }).ToList()
        };
        db.RequestSubmissions.Add(entity);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException)
        {
            // Hai thành viên nộp cùng lúc: index duy nhất theo (yêu cầu, lần nộp) chỉ cho một bài vào.
            throw new ConflictException("Nhóm vừa có bài nộp khác, vui lòng tải lại trang.");
        }
        return entity.SubmissionId;
    }

    public async Task<bool> ReviewAsync(Guid submissionId, string decision, string? comment, int? rating, Guid reviewerId, CancellationToken ct)
    {
        var rows = await db.RequestSubmissions.Where(s => s.SubmissionId == submissionId && s.Decision == null)
            .ExecuteUpdateAsync(s => s
                .SetProperty(x => x.Decision, decision)
                .SetProperty(x => x.ReviewComment, comment)
                .SetProperty(x => x.Rating, rating)
                .SetProperty(x => x.ReviewedBy, reviewerId)
                .SetProperty(x => x.ReviewedAt, DateTime.UtcNow), ct);
        return rows > 0;
    }
}
