using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.MentorRequests.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MentorRequestQueries(AppDbContext db) : IMentorRequestQueries
{
    public async Task<IReadOnlyList<MentorRequestDto>> ListForGroupAsync(Guid groupId, CancellationToken ct)
        => await Project(db.MentorRequests.AsNoTracking().Where(r => r.GroupId == groupId)).ToListAsync(ct);

    public Task<MentorRequestDto?> GetAsync(Guid requestId, CancellationToken ct)
        => Project(db.MentorRequests.AsNoTracking().Where(r => r.RequestId == requestId)).FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<RequestSubmissionDto>> ListSubmissionsAsync(Guid requestId, CancellationToken ct)
        => await db.RequestSubmissions.AsNoTracking()
            .Where(s => s.RequestId == requestId)
            .OrderBy(s => s.Version)
            .Select(s => new RequestSubmissionDto(
                s.SubmissionId, s.Version, s.SubmittedBy, s.Submitter.DisplayName, s.Submitter.AvatarUrl, s.Note, s.LinkUrl, s.SubmittedAt,
                s.Files.OrderBy(f => f.CreatedAt).ThenBy(f => f.FileName)
                    .Select(f => new RequestFileDto(f.FileId, f.FileName, f.ContentType, f.FileSize,
                        "groups/" + s.Request.GroupId + "/requests/files/" + f.FileId + "/download"))
                    .ToList(),
                s.Decision == null
                    ? null
                    : new RequestReviewDto(s.Decision, s.ReviewComment, s.Rating, s.ReviewedBy ?? Guid.Empty,
                        s.Reviewer!.DisplayName, s.ReviewedAt ?? s.SubmittedAt)))
            .ToListAsync(ct);

    public Task<RequestFileRecord?> FindFileAsync(Guid fileId, CancellationToken ct)
        => db.RequestSubmissionFiles.AsNoTracking().Where(f => f.FileId == fileId)
            .Select(f => new RequestFileRecord(f.FileId, f.Submission.Request.GroupId, f.StorageKey, f.FileName, f.ContentType))
            .FirstOrDefaultAsync(ct);

    // IsOverdue để false: service tính theo giờ hiện tại.
    private static IQueryable<MentorRequestDto> Project(IQueryable<MentorRequest> requests)
        => requests.OrderByDescending(r => r.CreatedAt)
            .Select(r => new MentorRequestDto(r.RequestId, r.GroupId, r.MentorId, r.Mentor.DisplayName, r.Mentor.AvatarUrl,
                r.Title, r.Description, r.DueAt, r.Status, false, r.Submissions.Count, r.CreatedAt, r.UpdatedAt));
}
