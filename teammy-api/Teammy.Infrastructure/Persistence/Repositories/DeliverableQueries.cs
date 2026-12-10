using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Deliverables.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class DeliverableQueries(AppDbContext db) : IDeliverableQueries
{
    public async Task<IReadOnlyList<DeliverableRequirementDto>> ListRequirementsAsync(Guid semesterId, CancellationToken ct)
        => (await db.DeliverableRequirements.AsNoTracking()
            .Where(r => r.Milestone.SemesterId == semesterId)
            .OrderBy(r => r.Milestone.SortOrder).ThenBy(r => r.Milestone.StartDate).ThenBy(r => r.SortOrder).ThenBy(r => r.Name)
            .Select(ToRecord)
            .ToListAsync(ct)).Select(r => r.Requirement).ToList();

    public Task<DeliverableRequirementRecord?> GetRequirementAsync(Guid requirementId, CancellationToken ct)
        => db.DeliverableRequirements.AsNoTracking().Where(r => r.RequirementId == requirementId).Select(ToRecord).FirstOrDefaultAsync(ct)!;

    public async Task<IReadOnlyList<DeliverableGroupRef>> ListGroupsAsync(Guid semesterId, CancellationToken ct)
        => await db.Groups.AsNoTracking().Where(g => g.SemesterId == semesterId)
            .OrderBy(g => g.Name)
            .Select(g => new DeliverableGroupRef(g.GroupId, g.Name))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<DeliverableStatusRow>> ListLatestStatusesAsync(Guid semesterId, CancellationToken ct)
        => await db.DeliverableSubmissions.AsNoTracking()
            .Where(s => s.Requirement.Milestone.SemesterId == semesterId
                && s.Version == db.DeliverableSubmissions.Where(o => o.RequirementId == s.RequirementId && o.GroupId == s.GroupId).Max(o => o.Version))
            .Select(s => new DeliverableStatusRow(s.GroupId, s.RequirementId, s.Version, s.SubmittedAt, s.SubmittedAt > s.Requirement.DueUtc))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<DeliverableSubmissionRow>> ListSubmissionsAsync(Guid groupId, CancellationToken ct)
        => await Submissions(db.DeliverableSubmissions.AsNoTracking().Where(s => s.GroupId == groupId).OrderByDescending(s => s.Version))
            .ToListAsync(ct);

    public async Task<DeliverableSubmissionDto?> GetSubmissionAsync(Guid submissionId, CancellationToken ct)
        => (await Submissions(db.DeliverableSubmissions.AsNoTracking().Where(s => s.SubmissionId == submissionId)).FirstOrDefaultAsync(ct))?.Submission;

    public Task<bool> HasSubmissionAsync(Guid requirementId, Guid groupId, CancellationToken ct)
        => db.DeliverableSubmissions.AnyAsync(s => s.RequirementId == requirementId && s.GroupId == groupId, ct);

    public Task<DeliverableFileRecord?> FindFileAsync(Guid fileId, CancellationToken ct)
        => db.DeliverableFiles.AsNoTracking().Where(f => f.FileId == fileId)
            .Select(f => new DeliverableFileRecord(f.FileId, f.Submission.GroupId, f.StorageKey, f.FileName, f.ContentType))
            .FirstOrDefaultAsync(ct);

    private static IQueryable<DeliverableSubmissionRow> Submissions(IQueryable<DeliverableSubmission> submissions)
        => submissions.Select(s => new DeliverableSubmissionRow(s.RequirementId, new DeliverableSubmissionDto(
            s.SubmissionId, s.Version, s.SubmittedBy, s.Submitter.DisplayName, s.SubmittedAt, s.LinkUrl, s.Note,
            s.SubmittedAt > s.Requirement.DueUtc,
            s.Files.OrderBy(f => f.FileName).Select(f => new DeliverableFileDto(f.FileId, f.FileName, f.SizeBytes)).ToList())));

    private static readonly Expression<Func<DeliverableRequirement, DeliverableRequirementRecord>> ToRecord
        = r => new DeliverableRequirementRecord(
            new DeliverableRequirementDto(r.RequirementId, r.MilestoneId, r.Milestone.Name, r.Name, r.Kind, r.Description, r.DueUtc,
                r.AllowResubmit, r.SortOrder, r.Submissions.Count),
            r.Milestone.SemesterId);
}
