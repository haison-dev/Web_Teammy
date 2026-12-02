using Teammy.Application.Common.Exceptions;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.ProjectTracking.Dtos;

namespace Teammy.Application.ProjectTracking.Services;

public sealed class ProjectTrackingService(
    IProjectTrackingReadOnlyQueries read,
    IProjectTrackingRepository repo,
    IKanbanRepository kanban,
    IKanbanReadOnlyQueries kanbanRead,
    IGroupAccessQueries access,
    IActivityLogService activityLog,
    IUnitOfWork unitOfWork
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

        return await repo.CreateBacklogItemAsync(groupId, currentUserId, payload, ct);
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

        await repo.UpdateBacklogItemAsync(backlogItemId, groupId, payload, ct);
    }

    public async Task ArchiveBacklogItemAsync(Guid groupId, Guid backlogItemId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureMemberAsync(groupId, currentUserId, ct);
        await repo.ArchiveBacklogItemAsync(backlogItemId, groupId, ct);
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
        return await repo.CreateMilestoneAsync(groupId, currentUserId, payload, ct);
    }

    public async Task UpdateMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, UpdateMilestoneRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        ValidateMilestoneName(req.Name);

        var payload = req with { Name = req.Name.Trim(), Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(), Status = req.Status.Trim() };
        await repo.UpdateMilestoneAsync(milestoneId, groupId, payload, ct);
    }

    public async Task DeleteMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        await repo.DeleteMilestoneAsync(milestoneId, groupId, ct);
    }

    public async Task AssignMilestoneItemsAsync(Guid groupId, Guid milestoneId, Guid currentUserId, AssignMilestoneItemsRequest req, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        if (req.BacklogItemIds is null || req.BacklogItemIds.Count == 0)
            throw new BadRequestException("Vui lòng cung cấp BacklogItemIds.");

        await repo.AssignMilestoneItemsAsync(milestoneId, groupId, req.BacklogItemIds, ct);
    }

    public async Task RemoveMilestoneItemAsync(Guid groupId, Guid milestoneId, Guid backlogItemId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureLeaderAsync(groupId, currentUserId, ct);
        await repo.RemoveMilestoneItemAsync(milestoneId, backlogItemId, groupId, ct);
    }

    public async Task<ProjectReportVm> GetProjectReportAsync(Guid groupId, Guid currentUserId, Guid? milestoneId, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        return await read.BuildProjectReportAsync(groupId, milestoneId, ct);
    }

    public async Task<MemberScoreReportVm> GetMemberScoresAsync(Guid groupId, Guid currentUserId, MemberScoreQuery req, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        if (req.From > req.To)
            throw new BadRequestException("From phải trước To.");

        static int ClampWeight(int? value, int fallback)
            => value.HasValue ? Math.Max(0, value.Value) : fallback;

        var weights = new MemberScoreWeightsVm(
            ClampWeight(req.High, 5),
            ClampWeight(req.Medium, 3),
            ClampWeight(req.Low, 1)
        );

        var fromUtc = DateTime.SpecifyKind(req.From.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
        var toUtc = DateTime.SpecifyKind(req.To.ToDateTime(TimeOnly.MaxValue), DateTimeKind.Utc);

        return await read.BuildMemberScoresReportAsync(groupId, fromUtc, toUtc, weights, ct);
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
        await unitOfWork.ExecuteAsync(async () =>
        {
            await repo.ExtendMilestoneTargetDateAsync(milestoneId, groupId, req.NewTargetDate, ct);
            await activityLog.LogAsync(new ActivityLogCreateRequest(currentUserId, "milestone", "extend_target_date")
            {
                GroupId = groupId,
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
        var (targetMilestoneId, newMilestoneId) = await unitOfWork.ExecuteAsync(async () =>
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

        return new MilestoneActionResultVm(
            Success: true,
            Action: "move_tasks",
            Message: $"Đã chuyển các hạng mục chưa hoàn thành sang cột mốc '{targetMilestoneName}'.",
            NewMilestoneId: newMilestoneId
        );
    }

    private static string FormatDate(DateOnly? date) => date?.ToString("dd/MM/yyyy") ?? "chưa đặt";

    public async Task<TimelineVm> GetTimelineAsync(Guid groupId, Guid currentUserId, DateOnly? startDate, DateOnly? endDate, CancellationToken ct)
    {
        await EnsureViewerAccessAsync(groupId, currentUserId, ct);
        return await read.GetTimelineAsync(groupId, startDate, endDate, ct);
    }

    private async Task EnsureViewerAccessAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        if (await access.IsMemberAsync(groupId, userId, ct)) return;
        if (await access.IsMentorAsync(groupId, userId, ct)) return;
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
