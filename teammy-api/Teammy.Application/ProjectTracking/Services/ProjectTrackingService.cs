using Microsoft.Extensions.Logging;
﻿using Teammy.Application.Common.Exceptions;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Services;
using Teammy.Application.ProjectTracking.Dtos;

namespace Teammy.Application.ProjectTracking.Services;

public sealed class ProjectTrackingService(
    IProjectTrackingReadOnlyQueries read,
    IProjectTrackingRepository repo,
    IKanbanRepository kanban,
    IKanbanReadOnlyQueries kanbanRead,
    IGroupAccessQueries access,
    IActivityLogService activityLog,
    IWorkspaceNotifier workspace,
    ILogger<ProjectTrackingService> logger,
    IWorkspaceWriteService workspaceWrites
) : IProjectTrackingService
{
    public async Task<IReadOnlyList<BacklogItemVm>> ListBacklogAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        return await read.ListBacklogAsync(groupId, ct);
    }

    public async Task<Guid> CreateBacklogItemAsync(Guid groupId, Guid currentUserId, CreateBacklogItemRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        ValidateBacklogTitle(req.Title);

        var payload = req with
        {
            Title = req.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
            Priority = string.IsNullOrWhiteSpace(req.Priority) ? null : req.Priority.Trim(),
            Category = string.IsNullOrWhiteSpace(req.Category) ? null : req.Category.Trim()
        };

        var backlogItemId = await workspaceWrites.ExecuteAsync(groupId, () => repo.CreateBacklogItemAsync(groupId, currentUserId, payload, ct), ct);
        await PublishAsync(groupId, currentUserId, "backlog", "BACKLOG_CREATED", backlogItemId, $"đã thêm hạng mục backlog '{payload.Title}'.", ct);
        return backlogItemId;
    }

    public async Task UpdateBacklogItemAsync(Guid groupId, Guid backlogItemId, Guid currentUserId, UpdateBacklogItemRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        ValidateBacklogTitle(req.Title);

        var payload = req with
        {
            Title = req.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
            Priority = string.IsNullOrWhiteSpace(req.Priority) ? null : req.Priority.Trim(),
            Category = string.IsNullOrWhiteSpace(req.Category) ? null : req.Category.Trim(),
            Status = req.Status.Trim()
        };

        await workspaceWrites.ExecuteAsync(groupId, () => repo.UpdateBacklogItemAsync(backlogItemId, groupId, payload, ct), ct);
        await PublishAsync(groupId, currentUserId, "backlog", "BACKLOG_UPDATED", backlogItemId, $"đã cập nhật hạng mục backlog '{payload.Title}'.", ct);
    }

    public async Task ArchiveBacklogItemAsync(Guid groupId, Guid backlogItemId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        await workspaceWrites.ExecuteAsync(groupId, () => repo.ArchiveBacklogItemAsync(backlogItemId, groupId, ct), ct);
        await PublishAsync(groupId, currentUserId, "backlog", "BACKLOG_ARCHIVED", backlogItemId, "đã lưu trữ một hạng mục backlog.", ct);
    }

    public async Task<Guid> PromoteBacklogItemAsync(Guid groupId, Guid backlogItemId, Guid currentUserId, PromoteBacklogItemRequest req, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        ValidateColumnId(req.ColumnId);
        if (await kanbanRead.GetColumnGroupIdAsync(req.ColumnId, ct) != groupId)
            throw new NotFoundException("Không tìm thấy cột trong bảng của nhóm.");

        var item = await read.GetBacklogItemAsync(backlogItemId, groupId, ct)
                  ?? throw new NotFoundException("Không tìm thấy hạng mục backlog.");
        if (item.GroupId != groupId)
            throw new ForbiddenException("Hạng mục backlog không thuộc nhóm này.");
        if (string.Equals(item.Status, "archived", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Không thể đưa hạng mục đã lưu trữ lên bảng.");
        if (item.LinkedTaskId is not null)
            throw new ConflictException("Hạng mục này đã có trên bảng.");

        var taskStatus = string.IsNullOrWhiteSpace(req.TaskStatus) ? null : req.TaskStatus.Trim();
        var taskDueDate = req.TaskDueDate ?? item.DueDate;

        var taskId = await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            await kanban.EnsureBoardForGroupAsync(groupId, ct);
            return await kanban.CreateTaskAsync(
                groupId,
                req.ColumnId,
                item.Title,
                item.Description,
                item.Priority,
                taskStatus,
                taskDueDate,
                backlogItemId,
                ct);
        }, ct);
        await PublishAsync(groupId, currentUserId, "task", "TASK_CREATED", taskId, $"đã đưa hạng mục backlog '{item.Title}' lên bảng.", ct);
        await PublishAsync(groupId, currentUserId, "backlog", "BACKLOG_PROMOTED", backlogItemId, null, ct);
        return taskId;
    }

    public async Task<IReadOnlyList<MilestoneVm>> ListMilestonesAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        return await read.ListMilestonesAsync(groupId, ct);
    }

    public async Task<Guid> CreateMilestoneAsync(Guid groupId, Guid currentUserId, CreateMilestoneRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        ValidateMilestoneName(req.Name);

        var payload = req with { Name = req.Name.Trim(), Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim() };
        var milestoneId = await workspaceWrites.ExecuteAsync(groupId, () => repo.CreateMilestoneAsync(groupId, currentUserId, payload, ct), ct);
        await PublishAsync(groupId, currentUserId, "milestone", "MILESTONE_CREATED", milestoneId, $"đã tạo cột mốc '{payload.Name}'.", ct, notifyGroup: true);
        return milestoneId;
    }

    public async Task UpdateMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, UpdateMilestoneRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        ValidateMilestoneName(req.Name);

        var payload = req with { Name = req.Name.Trim(), Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(), Status = req.Status.Trim() };
        await workspaceWrites.ExecuteAsync(groupId, () => repo.UpdateMilestoneAsync(milestoneId, groupId, payload, ct), ct);
        await PublishAsync(groupId, currentUserId, "milestone", "MILESTONE_UPDATED", milestoneId, $"đã cập nhật cột mốc '{payload.Name}'.", ct);
    }

    public async Task DeleteMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        await workspaceWrites.ExecuteAsync(groupId, () => repo.DeleteMilestoneAsync(milestoneId, groupId, ct), ct);
        await PublishAsync(groupId, currentUserId, "milestone", "MILESTONE_DELETED", milestoneId, "đã xóa một cột mốc.", ct);
    }

    public async Task AssignMilestoneItemsAsync(Guid groupId, Guid milestoneId, Guid currentUserId, AssignMilestoneItemsRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        if (req.BacklogItemIds is null || req.BacklogItemIds.Count == 0)
            throw new BadRequestException("Vui lòng cung cấp BacklogItemIds.");

        await workspaceWrites.ExecuteAsync(groupId, () => repo.AssignMilestoneItemsAsync(milestoneId, groupId, req.BacklogItemIds, ct), ct);
        await PublishAsync(groupId, currentUserId, "milestone", "MILESTONE_ITEMS_CHANGED", milestoneId, "đã đưa hạng mục backlog vào cột mốc.", ct);
    }

    public async Task RemoveMilestoneItemAsync(Guid groupId, Guid milestoneId, Guid backlogItemId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        await workspaceWrites.ExecuteAsync(groupId, () => repo.RemoveMilestoneItemAsync(milestoneId, backlogItemId, groupId, ct), ct);
        await PublishAsync(groupId, currentUserId, "milestone", "MILESTONE_ITEMS_CHANGED", milestoneId, "đã gỡ hạng mục backlog khỏi cột mốc.", ct);
    }

    public async Task<ProjectReportVm> GetProjectReportAsync(Guid groupId, Guid currentUserId, Guid? milestoneId, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        return await read.BuildProjectReportAsync(groupId, milestoneId, ct);
    }

    public async Task<MemberPerformanceReportVm> GetMemberPerformanceAsync(Guid groupId, Guid currentUserId, MemberPerformanceQuery query, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        if (query.From.HasValue && query.To.HasValue && query.From > query.To)
            throw new BadRequestException("Ngày bắt đầu phải trước ngày kết thúc.");

        var data = await read.GetMemberPerformanceDataAsync(groupId, ct);
        var report = MemberPerformanceCalculator.Build(data, query.From, query.To, DateOnly.FromDateTime(DateTime.UtcNow));

        // Thành viên thường chỉ xem điểm của mình; trưởng nhóm, mentor và điều phối viên xem toàn bộ.
        var seesOnlyOwnScore = await access.IsMemberAsync(groupId, currentUserId, ct)
            && !await access.IsLeaderAsync(groupId, currentUserId, ct);
        return seesOnlyOwnScore
            ? report with { Members = report.Members.Where(m => m.MemberId == currentUserId).ToList() }
            : report;
    }

    public async Task<MilestoneOverdueActionsVm> GetMilestoneOverdueActionsAsync(Guid groupId, Guid milestoneId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        return await read.GetMilestoneOverdueActionsAsync(milestoneId, groupId, ct)
            ?? throw new NotFoundException("Không tìm thấy cột mốc.");
    }

    public async Task<MilestoneActionResultVm> ExtendMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, ExtendMilestoneRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);

        var milestone = await read.GetMilestoneAsync(milestoneId, ct)
            ?? throw new NotFoundException("Không tìm thấy cột mốc.");

        if (milestone.GroupId != groupId)
            throw new ForbiddenException("Cột mốc không thuộc nhóm này.");

        var oldTargetDate = milestone.TargetDate;
        await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            await repo.ExtendMilestoneTargetDateAsync(milestoneId, groupId, req.NewTargetDate, ct);
            await activityLog.LogAsync(new ActivityLogCreateRequest(currentUserId, "milestone", "extend_target_date")
            {
                GroupId = groupId,
                NotifyGroup = true,
                EntityId = milestoneId,
                Message = $"Gia hạn cột mốc '{milestone.Name}' từ {FormatDate(oldTargetDate)} đến {FormatDate(req.NewTargetDate)}.",
                Metadata = new Dictionary<string, object>
                {
                    ["old_target_date"] = oldTargetDate?.ToString("yyyy-MM-dd") ?? "",
                    ["new_target_date"] = req.NewTargetDate.ToString("yyyy-MM-dd"),
                    ["milestone_name"] = milestone.Name
                }
            }, ct);
        }, ct);

        await PublishAsync(groupId, currentUserId, "milestone", "MILESTONE_UPDATED", milestoneId, null, ct);
        return new MilestoneActionResultVm(
            Success: true,
            Action: "extend",
            Message: $"Đã gia hạn cột mốc đến {FormatDate(req.NewTargetDate)}.",
            NewMilestoneId: null
        );
    }

    public async Task<MilestoneActionResultVm> MoveMilestoneTasksAsync(Guid groupId, Guid milestoneId, Guid currentUserId, MoveMilestoneTasksRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);

        var sourceMilestone = await read.GetMilestoneAsync(milestoneId, ct)
            ?? throw new NotFoundException("Không tìm thấy cột mốc nguồn.");

        if (sourceMilestone.GroupId != groupId)
            throw new ForbiddenException("Cột mốc không thuộc nhóm này.");

        string targetMilestoneName;
        Guid? existingTargetId = null;
        if (req.CreateNewMilestone)
        {
            if (string.IsNullOrWhiteSpace(req.NewMilestoneName))
                throw new BadRequestException("Tạo cột mốc mới bắt buộc có NewMilestoneName.");
            targetMilestoneName = req.NewMilestoneName.Trim();
        }
        else
        {
            if (!req.TargetMilestoneId.HasValue || req.TargetMilestoneId.Value == Guid.Empty)
                throw new BadRequestException("Khi không tạo cột mốc mới, bắt buộc có TargetMilestoneId.");

            var target = await read.GetMilestoneAsync(req.TargetMilestoneId.Value, ct)
                ?? throw new NotFoundException("Không tìm thấy cột mốc đích.");
            if (target.GroupId != groupId)
                throw new ForbiddenException("Cột mốc đích không thuộc nhóm này.");
            if (target.MilestoneId == milestoneId)
                throw new BadRequestException("Cột mốc đích phải khác cột mốc nguồn.");

            existingTargetId = target.MilestoneId;
            targetMilestoneName = target.Name;
        }

        // Tạo cột mốc mới, chuyển công việc và ghi nhật ký phải thành công cùng nhau.
        var (targetMilestoneId, newMilestoneId) = await workspaceWrites.ExecuteAsync(groupId, async () =>
        {
            Guid? createdId = null;
            if (req.CreateNewMilestone)
            {
                createdId = await repo.CreateMilestoneAsync(
                    groupId,
                    currentUserId,
                    new CreateMilestoneRequest(targetMilestoneName, req.NewMilestoneDescription?.Trim(), req.NewMilestoneTargetDate),
                    ct);
            }

            var targetId = createdId ?? existingTargetId!.Value;
            await repo.MoveIncompleteTasksToMilestoneAsync(milestoneId, targetId, ct);

            await activityLog.LogAsync(new ActivityLogCreateRequest(currentUserId, "milestone", "move_incomplete_tasks")
            {
                GroupId = groupId,
                NotifyGroup = true,
                EntityId = milestoneId,
                Message = $"Chuyển các hạng mục chưa hoàn thành từ cột mốc '{sourceMilestone.Name}' sang '{targetMilestoneName}'.",
                Metadata = new Dictionary<string, object>
                {
                    ["source_milestone_id"] = milestoneId.ToString(),
                    ["source_milestone_name"] = sourceMilestone.Name,
                    ["target_milestone_id"] = targetId.ToString(),
                    ["target_milestone_name"] = targetMilestoneName,
                    ["created_new_milestone"] = req.CreateNewMilestone
                }
            }, ct);

            return (targetId, createdId);
        }, ct);

        await PublishAsync(groupId, currentUserId, "milestone", "MILESTONE_UPDATED", milestoneId, null, ct);
        return new MilestoneActionResultVm(
            Success: true,
            Action: "move_tasks",
            Message: $"Đã chuyển các hạng mục chưa hoàn thành sang cột mốc '{targetMilestoneName}'.",
            NewMilestoneId: newMilestoneId
        );
    }

    /// <summary>Báo cho người đang mở workspace tải lại và ghi nhật ký nhóm; lỗi realtime chỉ ghi log vì dữ liệu đã lưu xong.</summary>
    private async Task PublishAsync(Guid groupId, Guid actorId, string entity, string action, Guid? entityId, string? message, CancellationToken ct, bool notifyGroup = false)
    {
        try
        {
            await workspace.NotifyChangedAsync(new WorkspaceChangeDto(groupId, entity, action, entityId, actorId, DateTime.UtcNow), ct);
            if (message is null) return;

            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, entity, action)
            {
                GroupId = groupId,
                EntityId = entityId,
                Message = message,
                NotifyGroup = notifyGroup
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không gửi được cập nhật realtime của workspace {GroupId} ({Action}).", groupId, action);
        }
    }

    private static string FormatDate(DateOnly? date) => date?.ToString("dd/MM/yyyy") ?? "chưa đặt";

    public async Task<TimelineVm> GetTimelineAsync(Guid groupId, Guid currentUserId, DateOnly? startDate, DateOnly? endDate, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        return await read.GetTimelineAsync(groupId, startDate, endDate, ct);
    }

    private async Task EnsureViewerAccessAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.CanViewWorkspaceAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không được xem dữ liệu theo dõi tiến độ.");
    }

    private async Task EnsureMemberAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.IsMemberAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
    }

    private async Task EnsureLeaderAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (!await access.IsLeaderAsync(groupId, userId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm được quản lý cột mốc.");
    }

    private static void ValidateBacklogTitle(string title)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new BadRequestException("Vui lòng nhập tiêu đề.");
    }

    private static void ValidateMilestoneName(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new BadRequestException("Vui lòng nhập tên cột mốc.");
    }

    private static void ValidateColumnId(Guid columnId)
    {
        if (columnId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp ColumnId.");
    }
}
