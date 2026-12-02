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
        var entity = await db.BacklogItems
            .Include(b => b.MilestoneItems)
            .FirstOrDefaultAsync(b => b.BacklogItemId == backlogItemId, ct)
            ?? throw new NotFoundException("Không tìm thấy hạng mục backlog.");
        if (entity.GroupId != groupId)
            throw new ForbiddenException("Hạng mục backlog không thuộc nhóm này.");

        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        await db.Tasks.Where(t => t.BacklogItemId == backlogItemId)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.BacklogItemId, (Guid?)null), ct);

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
        var sourceMilestone = await db.Milestones
            .Include(m => m.MilestoneItems)
            .ThenInclude(mi => mi.BacklogItem)
            .ThenInclude(b => b.Tasks)
            .ThenInclude(t => t.Column)
            .FirstOrDefaultAsync(m => m.MilestoneId == sourceMilestoneId, ct)
            ?? throw new NotFoundException("Không tìm thấy cột mốc nguồn.");

        var finalTargetMilestoneId = targetMilestoneId;

        // Hạng mục chưa hoàn thành: backlog chưa xong và chưa có công việc nằm ở cột hoàn thành.
        var incompleteItems = sourceMilestone.MilestoneItems
            .Where(mi =>
            {
                var isBacklogCompleted = string.Equals(mi.BacklogItem.Status, "completed", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(mi.BacklogItem.Status, "archived", StringComparison.OrdinalIgnoreCase);
                var isTaskDone = mi.BacklogItem.Tasks.Any(t => t.Column.IsDone);
                return !isBacklogCompleted && !isTaskDone;
            })
            .Select(mi => mi.BacklogItemId)
            .ToList();

        if (incompleteItems.Count == 0)
            return;

        // Gỡ liên kết với cột mốc nguồn
        var oldLinks = await db.MilestoneItems
            .Where(mi => mi.MilestoneId == sourceMilestoneId && incompleteItems.Contains(mi.BacklogItemId))
            .ToListAsync(ct);
        db.MilestoneItems.RemoveRange(oldLinks);

        // Gắn vào cột mốc đích
        var now = DateTime.UtcNow;
        foreach (var backlogItemId in incompleteItems)
        {
            // Bỏ qua hạng mục đã có trong cột mốc đích
            var existingLink = await db.MilestoneItems
                .FirstOrDefaultAsync(mi => mi.MilestoneId == finalTargetMilestoneId && mi.BacklogItemId == backlogItemId, ct);
            if (existingLink is null)
            {
                db.MilestoneItems.Add(new MilestoneItem
                {
                    MilestoneItemId = Guid.NewGuid(),
                    MilestoneId = finalTargetMilestoneId,
                    BacklogItemId = backlogItemId,
                    AddedAt = now
                });
            }
        }

        await db.SaveChangesAsync(ct);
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
