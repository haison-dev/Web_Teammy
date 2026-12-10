using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Deliverables.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class DeliverableRepository(AppDbContext db) : IDeliverableRepository
{
    public async Task<Guid> CreateRequirementAsync(Guid milestoneId, DeliverableRequirementModel model, CancellationToken ct)
    {
        var entity = new DeliverableRequirement { RequirementId = Guid.NewGuid(), MilestoneId = milestoneId, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow };
        Apply(entity, model);
        db.DeliverableRequirements.Add(entity);
        await SaveRequirementAsync(ct);
        return entity.RequirementId;
    }

    public async Task UpdateRequirementAsync(Guid requirementId, DeliverableRequirementModel model, CancellationToken ct)
    {
        var entity = await db.DeliverableRequirements.FirstOrDefaultAsync(r => r.RequirementId == requirementId, ct)
            ?? throw new NotFoundException("Không tìm thấy yêu cầu nộp.");
        Apply(entity, model);
        entity.UpdatedAt = DateTime.UtcNow;
        await SaveRequirementAsync(ct);
    }

    public async Task DeleteRequirementAsync(Guid requirementId, CancellationToken ct)
    {
        try
        {
            await db.DeliverableRequirements.Where(r => r.RequirementId == requirementId).ExecuteDeleteAsync(ct);
        }
        catch (Exception ex) when (IsForeignKeyViolation(ex))
        {
            // Có bài nộp mới chen vào đúng lúc xóa: khóa ngoại chặn xóa.
            throw new ConflictException(RequirementChangedMessage, ex);
        }
    }

    public async Task<Guid> AddSubmissionAsync(Guid requirementId, Guid groupId, Guid submittedBy, string? note, string? linkUrl,
        IReadOnlyList<StoredDeliverableFile> files, CancellationToken ct)
    {
        var version = (await db.DeliverableSubmissions.Where(s => s.RequirementId == requirementId && s.GroupId == groupId)
            .MaxAsync(s => (int?)s.Version, ct) ?? 0) + 1;
        var entity = new DeliverableSubmission
        {
            SubmissionId = Guid.NewGuid(),
            RequirementId = requirementId,
            GroupId = groupId,
            Version = version,
            SubmittedBy = submittedBy,
            SubmittedAt = DateTime.UtcNow,
            LinkUrl = linkUrl,
            Note = note,
            Files = files.Select(f => new DeliverableFile
            {
                FileId = Guid.NewGuid(), StorageKey = f.StorageKey, FileName = f.FileName, ContentType = f.ContentType, SizeBytes = f.SizeBytes
            }).ToList()
        };
        db.DeliverableSubmissions.Add(entity);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException)
        {
            // Hai lần nộp cùng lúc: index duy nhất theo (yêu cầu, nhóm, lần nộp) chỉ cho một bài vào.
            throw new ConflictException("Nhóm vừa có bài nộp khác, vui lòng tải lại trang.");
        }
        catch (DbUpdateException ex) when (IsForeignKeyViolation(ex))
        {
            // Yêu cầu vừa bị xóa trong lúc nộp bài.
            throw new ConflictException(RequirementChangedMessage, ex);
        }
        return entity.SubmissionId;
    }

    private const string RequirementChangedMessage = "Yêu cầu vừa thay đổi, vui lòng tải lại.";
    private const int ForeignKeyViolation = 547;

    private static bool IsForeignKeyViolation(Exception ex)
        => ex is SqlException { Number: ForeignKeyViolation } || ex.InnerException is SqlException { Number: ForeignKeyViolation };

    private static void Apply(DeliverableRequirement entity, DeliverableRequirementModel model)
    {
        entity.Name = model.Name;
        entity.Kind = model.Kind;
        entity.Description = model.Description;
        entity.DueUtc = model.DueUtc;
        entity.AllowResubmit = model.AllowResubmit;
        entity.SortOrder = model.SortOrder;
    }

    private async Task SaveRequirementAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex)
        {
            throw new ConflictException("Mốc đã có yêu cầu nộp cùng tên.", ex);
        }
    }
}
