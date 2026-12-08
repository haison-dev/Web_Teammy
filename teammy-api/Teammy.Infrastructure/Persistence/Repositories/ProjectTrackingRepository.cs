using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.ProjectTracking.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ProjectTrackingRepository(AppDbContext db) : IProjectTrackingRepository
{
    private static readonly HashSet<string> BacklogStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "planned","ready","in_progress","blocked","completed","archived"
    };

    private static readonly HashSet<string> MilestoneStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "planned","in_progress","completed","blocked","archived","slipped"
    };

    public async Task<Guid> CreateBacklogItemAsync(Guid groupId, Guid createdBy, CreateBacklogItemRequest req, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var entity = new BacklogItem
        {
            BacklogItemId = Guid.NewGuid(),
            GroupId = groupId,
            Title = req.Title,
            Description = req.Description,
            Priority = req.Priority,
            Category = req.Category,
            StoryPoints = req.StoryPoints,
            OwnerUserId = req.OwnerUserId,
            CreatedBy = createdBy,
            DueDate = req.DueDate,
            Status = "planned",
            CreatedAt = now,
            UpdatedAt = now
        };

        db.BacklogItems.Add(entity);
        await db.SaveChangesAsync(ct);
        return entity.BacklogItemId;
    }

    public async Task UpdateBacklogItemAsync(Guid backlogItemId, Guid groupId, UpdateBacklogItemRequest req, CancellationToken ct)
    {
        var entity = await db.BacklogItems.FirstOrDefaultAsync(b => b.BacklogItemId == backlogItemId, ct)
                    ?? throw new NotFoundException("Không tìm thấy hạng mục backlog.");
        if (entity.GroupId != groupId)
            throw new ForbiddenException("Hạng mục backlog không thuộc nhóm này.");

        var status = NormalizeBacklogStatus(req.Status);

        entity.Title = req.Title;
        entity.Description = req.Description;
        entity.Priority = req.Priority;
        entity.Category = req.Category;
        entity.StoryPoints = req.StoryPoints;
        entity.OwnerUserId = req.OwnerUserId;
        entity.DueDate = req.DueDate;
        entity.Status = status;
        entity.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
    }

    public async Task ArchiveBacklogItemAsync(Guid backlogItemId, Guid groupId, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        var entity = await db.BacklogItems
            .Include(b => b.MilestoneItems)
            .FirstOrDefaultAsync(b => b.BacklogItemId == backlogItemId, ct)
            ?? throw new NotFoundException("Không tìm thấy hạng mục backlog.");
        if (entity.GroupId != groupId)
            throw new ForbiddenException("Hạng mục backlog không thuộc nhóm này.");

        if (await db.Tasks.AnyAsync(t => t.BacklogItemId == backlogItemId, ct))
            throw new ConflictException("Hãy gỡ liên kết công việc trước khi xóa hạng mục backlog.");

        db.MilestoneItems.RemoveRange(entity.MilestoneItems);
        db.BacklogItems.Remove(entity);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task<Guid> CreateMilestoneAsync(Guid groupId, Guid createdBy, CreateMilestoneRequest req, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var entity = new Milestone
        {
            MilestoneId = Guid.NewGuid(),
            GroupId = groupId,
            Name = req.Name,
            Description = req.Description,
            TargetDate = req.TargetDate,
            Status = "planned",
            CompletedAt = null,
            CreatedBy = createdBy,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.Milestones.Add(entity);
        await db.SaveChangesAsync(ct);
        return entity.MilestoneId;
    }

    public async Task UpdateMilestoneAsync(Guid milestoneId, Guid groupId, UpdateMilestoneRequest req, CancellationToken ct)
    {
        var entity = await db.Milestones.FirstOrDefaultAsync(m => m.MilestoneId == milestoneId, ct)
                    ?? throw new NotFoundException("Không tìm thấy cột mốc.");
        if (entity.GroupId != groupId)
            throw new ForbiddenException("Cột mốc không thuộc nhóm này.");

        entity.Name = req.Name;
        entity.Description = req.Description;
        entity.TargetDate = req.TargetDate;
        entity.Status = NormalizeMilestoneStatus(req.Status);
        entity.CompletedAt = req.CompletedAt;
        entity.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteMilestoneAsync(Guid milestoneId, Guid groupId, CancellationToken ct)
    {
        var entity = await db.Milestones.Include(m => m.MilestoneItems)
            .FirstOrDefaultAsync(m => m.MilestoneId == milestoneId, ct)
            ?? throw new NotFoundException("Không tìm thấy cột mốc.");
        if (entity.GroupId != groupId)
            throw new ForbiddenException("Cột mốc không thuộc nhóm này.");

        db.MilestoneItems.RemoveRange(entity.MilestoneItems);
        db.Milestones.Remove(entity);
        await db.SaveChangesAsync(ct);
    }

    public async Task AssignMilestoneItemsAsync(Guid milestoneId, Guid groupId, IReadOnlyList<Guid> backlogItemIds, CancellationToken ct)
    {
        var milestone = await db.Milestones.FirstOrDefaultAsync(m => m.MilestoneId == milestoneId, ct)
                        ?? throw new NotFoundException("Không tìm thấy cột mốc.");
        if (milestone.GroupId != groupId)
            throw new ForbiddenException("Cột mốc không thuộc nhóm này.");

        var ids = backlogItemIds.Where(id => id != Guid.Empty).Distinct().ToArray();
        if (ids.Length == 0) return;

        var backlogItems = await db.BacklogItems.Where(b => ids.Contains(b.BacklogItemId)).ToListAsync(ct);
        if (backlogItems.Count != ids.Length)
            throw new NotFoundException("Không tìm thấy một hoặc nhiều hạng mục backlog.");
        if (backlogItems.Any(b => b.GroupId != groupId))
            throw new ForbiddenException("Các hạng mục backlog phải thuộc cùng một nhóm.");

        var existingLinks = await db.MilestoneItems.Where(mi => ids.Contains(mi.BacklogItemId)).ToListAsync(ct);
        db.MilestoneItems.RemoveRange(existingLinks.Where(mi => mi.MilestoneId != milestoneId));

        var now = DateTime.UtcNow;
        var missing = ids.Except(existingLinks.Where(mi => mi.MilestoneId == milestoneId).Select(mi => mi.BacklogItemId)).ToArray();
        foreach (var backlogId in missing)
        {
            db.MilestoneItems.Add(new MilestoneItem
            {
                MilestoneItemId = Guid.NewGuid(),
                MilestoneId = milestoneId,
                BacklogItemId = backlogId,
                AddedAt = now
            });
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task RemoveMilestoneItemAsync(Guid milestoneId, Guid backlogItemId, Guid groupId, CancellationToken ct)
    {
        var milestone = await db.Milestones.FirstOrDefaultAsync(m => m.MilestoneId == milestoneId, ct)
                        ?? throw new NotFoundException("Không tìm thấy cột mốc.");
        if (milestone.GroupId != groupId)
            throw new ForbiddenException("Cột mốc không thuộc nhóm này.");

        var link = await db.MilestoneItems
            .FirstOrDefaultAsync(mi => mi.MilestoneId == milestoneId && mi.BacklogItemId == backlogItemId, ct);
        if (link is null) return;

        db.MilestoneItems.Remove(link);
        await db.SaveChangesAsync(ct);
    }

    public async Task ExtendMilestoneTargetDateAsync(Guid milestoneId, Guid groupId, DateOnly newTargetDate, CancellationToken ct)
    {
        var milestone = await db.Milestones.FirstOrDefaultAsync(m => m.MilestoneId == milestoneId, ct)
                        ?? throw new NotFoundException("Không tìm thấy cột mốc.");
        if (milestone.GroupId != groupId)
            throw new ForbiddenException("Cột mốc không thuộc nhóm này.");

        milestone.TargetDate = newTargetDate;
        milestone.UpdatedAt = DateTime.UtcNow;

        // Cột mốc đang trễ hạn được gia hạn tới tương lai thì chuyển lại thành đang thực hiện.
        if (string.Equals(milestone.Status, "slipped", StringComparison.OrdinalIgnoreCase)
            && newTargetDate >= DateOnly.FromDateTime(DateTime.UtcNow))
        {
            milestone.Status = "in_progress";
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task MoveIncompleteTasksToMilestoneAsync(Guid sourceMilestoneId, Guid targetMilestoneId, CancellationToken ct)
    {
        if (!await db.Milestones.AnyAsync(m => m.MilestoneId == sourceMilestoneId, ct))
            throw new NotFoundException("Không tìm thấy cột mốc nguồn.");
        if (sourceMilestoneId == targetMilestoneId)
            throw new BadRequestException("Cột mốc đích phải khác cột mốc nguồn.");

        // Mỗi backlog chỉ có một liên kết. Như khi gắn lại, cấp ID và thời điểm mới ở mốc đích.
        var now = DateTime.UtcNow;
        await db.MilestoneItems.Where(mi => mi.MilestoneId == sourceMilestoneId
                && mi.BacklogItem.Status != "completed" && mi.BacklogItem.Status != "archived"
                && !mi.BacklogItem.Tasks.Any(t => t.Column.IsDone))
            .ExecuteUpdateAsync(set => set.SetProperty(mi => mi.MilestoneId, targetMilestoneId)
                .SetProperty(mi => mi.MilestoneItemId, mi => Guid.NewGuid())
                .SetProperty(mi => mi.AddedAt, now), ct);
    }

    private static string NormalizeBacklogStatus(string input)
    {
        var status = input?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(status) || !BacklogStatuses.Contains(status))
            throw new BadRequestException("Trạng thái hạng mục backlog không hợp lệ.");
        return status;
    }

    private static string NormalizeMilestoneStatus(string input)
    {
        var status = input?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(status) || !MilestoneStatuses.Contains(status))
            throw new BadRequestException("Trạng thái cột mốc không hợp lệ.");
        return status;
    }
}
