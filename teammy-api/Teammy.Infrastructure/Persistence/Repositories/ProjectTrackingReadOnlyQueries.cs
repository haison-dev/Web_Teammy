using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.ProjectTracking.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ProjectTrackingReadOnlyQueries(AppDbContext db) : IProjectTrackingReadOnlyQueries
{
    public async Task<IReadOnlyList<BacklogItemVm>> ListBacklogAsync(Guid groupId, CancellationToken ct)
    {
        var rows = await BuildBacklogQuery(groupId)
            .ToListAsync(ct);

        return rows
            .OrderBy(r => StatusOrder(r.Status))
            .ThenBy(r => r.DueDate ?? DateTime.MaxValue)
            .ThenBy(r => r.CreatedAt)
            .Select(MapToVm)
            .ToList();
    }

    public async Task<BacklogItemVm?> GetBacklogItemAsync(Guid backlogItemId, Guid groupId, CancellationToken ct)
    {
        var projection = await BuildBacklogQuery(groupId, backlogItemId)
            .FirstOrDefaultAsync(ct);
        return projection is null ? null : MapToVm(projection);
    }

    public async Task<IReadOnlyList<MilestoneVm>> ListMilestonesAsync(Guid groupId, CancellationToken ct)
    {
        var list = await db.Milestones.AsNoTracking()
            .Where(m => m.GroupId == groupId)
            .OrderBy(m => m.TargetDate)
            .ThenBy(m => m.Name)
            .Select(m => new
            {
                Milestone = m,
                Total = m.MilestoneItems.Count(),
                Completed = m.MilestoneItems.Count(mi => mi.BacklogItem.Status == "completed"),
                Items = m.MilestoneItems
                    .Select(mi => new
                    {
                        mi.BacklogItemId,
                        Title = mi.BacklogItem.Title,
                        Status = mi.BacklogItem.Status,
                        mi.BacklogItem.DueDate,
                        Task = mi.BacklogItem.Tasks
                            .OrderByDescending(t => t.UpdatedAt)
                            .Select(t => new { t.TaskId, t.Column.ColumnName, t.Column.IsDone })
                            .FirstOrDefault()
                    })
                    .ToList()
            })
            .ToListAsync(ct);

        return list.Select(x => new MilestoneVm(
            x.Milestone.MilestoneId,
            x.Milestone.GroupId,
            x.Milestone.Name,
            x.Milestone.Status,
            x.Milestone.TargetDate,
            x.Milestone.CompletedAt,
            x.Milestone.Description,
            x.Total,
            x.Completed,
            CalculatePercent(x.Completed, x.Total),
            x.Milestone.CreatedAt,
            x.Milestone.UpdatedAt,
            x.Items.Count == 0
                ? null
                : x.Items.Select(i => new MilestoneItemStatusVm(
                    i.BacklogItemId,
                    i.Title,
                    i.Status,
                    i.DueDate,
                    i.Task?.TaskId,
                    i.Task?.ColumnName,
                    i.Task?.IsDone
                )).ToList()
        )).ToList();
    }

    public async Task<MilestoneVm?> GetMilestoneAsync(Guid milestoneId, CancellationToken ct)
    {
        var data = await db.Milestones.AsNoTracking()
            .Where(m => m.MilestoneId == milestoneId)
            .Select(m => new
            {
                Milestone = m,
                Total = m.MilestoneItems.Count(),
                Completed = m.MilestoneItems.Count(mi => mi.BacklogItem.Status == "completed"),
                Items = m.MilestoneItems
                    .Select(mi => new
                    {
                        mi.BacklogItemId,
                        Title = mi.BacklogItem.Title,
                        Status = mi.BacklogItem.Status,
                        mi.BacklogItem.DueDate,
                        Task = mi.BacklogItem.Tasks
                            .OrderByDescending(t => t.UpdatedAt)
                            .Select(t => new { t.TaskId, t.Column.ColumnName, t.Column.IsDone })
                            .FirstOrDefault()
                    })
                    .ToList()
            })
            .FirstOrDefaultAsync(ct);

        if (data is null) return null;

        return new MilestoneVm(
            data.Milestone.MilestoneId,
            data.Milestone.GroupId,
            data.Milestone.Name,
            data.Milestone.Status,
            data.Milestone.TargetDate,
            data.Milestone.CompletedAt,
            data.Milestone.Description,
            data.Total,
            data.Completed,
            CalculatePercent(data.Completed, data.Total),
            data.Milestone.CreatedAt,
            data.Milestone.UpdatedAt,
            data.Items.Count == 0
                ? null
                : data.Items.Select(i => new MilestoneItemStatusVm(
                    i.BacklogItemId,
                    i.Title,
                    i.Status,
                    i.DueDate,
                    i.Task?.TaskId,
                    i.Task?.ColumnName,
                    i.Task?.IsDone
                )).ToList()
        );
    }

    public async Task<ProjectReportVm> BuildProjectReportAsync(Guid groupId, Guid? milestoneId, CancellationToken ct)
    {
        var project = await db.Groups.AsNoTracking()
            .Where(g => g.GroupId == groupId)
            .Select(g => new
            {
                g.GroupId,
                g.Name,
                g.Status,
                g.CreatedAt,
                g.UpdatedAt,
                Mentor = g.Mentor == null ? null : new { g.Mentor.UserId, g.Mentor.DisplayName }
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Không tìm thấy nhóm.");

        var leaders = await db.GroupMembers.AsNoTracking()
            .Where(m => m.GroupId == groupId && m.Status == "leader")
            .OrderBy(m => m.JoinedAt)
            .Select(m => new MemberProfileVm(m.UserId, m.User.DisplayName ?? string.Empty))
            .ToListAsync(ct);

        var activeMemberCount = await db.GroupMembers.AsNoTracking()
            .Where(m => m.GroupId == groupId && (m.Status == "leader" || m.Status == "member"))
            .CountAsync(ct);

        var mentorProfile = project.Mentor is null
            ? null
            : new MemberProfileVm(project.Mentor.UserId, project.Mentor.DisplayName ?? string.Empty);

        var tasksReport = await BuildTaskReportInternalAsync(groupId, milestoneId, ct);

        var snapshot = new TeamSnapshotVm(activeMemberCount, leaders, mentorProfile);

        var nextMilestone = tasksReport.Milestones
            .Where(m => !string.Equals(m.Status, "completed", StringComparison.OrdinalIgnoreCase))
            .OrderBy(m => m.TargetDate ?? DateOnly.MaxValue)
            .ThenBy(m => m.Name)
            .FirstOrDefault();

        var summary = new ProjectSummaryVm(
            project.GroupId,
            project.Name,
            project.Status,
            project.CreatedAt,
            project.UpdatedAt,
            tasksReport.Backlog.CompletionPercent,
            tasksReport.Backlog.Total,
            tasksReport.Backlog.Active,
            tasksReport.Backlog.Completed,
            tasksReport.Backlog.Blocked,
            tasksReport.Backlog.Overdue,
            tasksReport.Backlog.DueSoon,
            tasksReport.Milestones.Count,
            nextMilestone?.TargetDate,
            nextMilestone?.Name,
            nextMilestone?.MilestoneId
        );

        return new ProjectReportVm(summary, tasksReport, snapshot);
    }

    public async Task<MemberScoreReportVm> BuildMemberScoresReportAsync(
        Guid groupId,
        DateTime fromUtc,
        DateTime toUtc,
        MemberScoreWeightsVm weights,
        CancellationToken ct)
    {
        var members = await db.GroupMembers.AsNoTracking()
            .Where(m => m.GroupId == groupId && (m.Status == "leader" || m.Status == "member"))
            .Select(m => new
            {
                m.UserId,
                Name = m.User.DisplayName ?? m.User.Email ?? string.Empty
            })
            .Distinct()
            .OrderBy(m => m.Name)
            .ToListAsync(ct);

        if (members.Count == 0)
        {
            return new MemberScoreReportVm(
                new MemberScoreRangeVm(DateOnly.FromDateTime(fromUtc), DateOnly.FromDateTime(toUtc)),
                weights,
                Array.Empty<MemberScoreVm>()
            );
        }

        var memberIds = members.Select(m => m.UserId).ToArray();

        var assignments = await (
                from ta in db.TaskAssignments.AsNoTracking()
                join t in db.Tasks.AsNoTracking() on ta.TaskId equals t.TaskId
                join c in db.Columns.AsNoTracking() on t.ColumnId equals c.ColumnId
                where t.GroupId == groupId && Enumerable.Contains<Guid>(memberIds, ta.UserId)
                select new TaskAssignmentRow(
                    ta.UserId,
                    ta.AssignedAt,
                    t.TaskId,
                    t.Title,
                    t.Priority,
                    t.Status,
                    t.UpdatedAt,
                    c.IsDone
                ))
            .ToListAsync(ct);

        var grouped = assignments
            .GroupBy(a => a.UserId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var reportMembers = new List<MemberScoreVm>(members.Count);

        foreach (var member in members)
        {
            grouped.TryGetValue(member.UserId, out var rows);
            rows ??= new List<TaskAssignmentRow>();

            var assignedRows = rows
                .Where(r => r.AssignedAt >= fromUtc && r.AssignedAt <= toUtc)
                .ToList();

            var assignedIds = assignedRows
                .Select(r => r.TaskId)
                .Distinct()
                .ToList();

            var doneRows = assignedRows
                .Where(r => r.IsDone && r.UpdatedAt >= fromUtc && r.UpdatedAt <= toUtc)
                .GroupBy(r => r.TaskId)
                .Select(g => g.First())
                .ToList();

            var byPriority = new Dictionary<string, MemberPriorityScoreVm>(StringComparer.OrdinalIgnoreCase)
            {
                ["high"] = new MemberPriorityScoreVm(0, 0),
                ["medium"] = new MemberPriorityScoreVm(0, 0),
                ["low"] = new MemberPriorityScoreVm(0, 0)
            };

            var taskDetails = new List<MemberTaskDetailVm>();
            var totalScore = 0;

            foreach (var row in doneRows)
            {
                var priority = NormalizePriority(row.Priority);
                var weight = WeightForPriority(priority, weights);
                totalScore += weight;

                if (byPriority.TryGetValue(priority, out var bucket))
                    byPriority[priority] = new MemberPriorityScoreVm(bucket.Done + 1, bucket.Score + weight);
            }

            var detailRows = assignedRows
                .GroupBy(r => r.TaskId)
                .Select(g => g.OrderByDescending(x => x.UpdatedAt).First())
                .ToList();

            foreach (var row in detailRows)
            {
                var priority = NormalizePriority(row.Priority);
                var weight = WeightForPriority(priority, weights);
                var isDone = row.IsDone && row.UpdatedAt >= fromUtc && row.UpdatedAt <= toUtc;
                var contributed = isDone ? weight : 0;

                taskDetails.Add(new MemberTaskDetailVm(
                    row.TaskId,
                    row.Title,
                    priority,
                    weight,
                    isDone ? "DONE" : (row.Status ?? "TODO"),
                    isDone ? row.UpdatedAt : null,
                    contributed
                ));
            }

            reportMembers.Add(new MemberScoreVm(
                member.UserId,
                member.Name,
                totalScore,
                totalScore,
                0,
                0,
                new MemberTaskCountsVm(assignedIds.Count, doneRows.Count),
                byPriority,
                taskDetails
            ));
        }

        return new MemberScoreReportVm(
            new MemberScoreRangeVm(DateOnly.FromDateTime(fromUtc), DateOnly.FromDateTime(toUtc)),
            weights,
            reportMembers
        );
    }

    private async Task<TaskReportVm> BuildTaskReportInternalAsync(Guid groupId, Guid? milestoneId, CancellationToken ct)
    {
        var backlogQuery = db.BacklogItems.AsNoTracking().Where(b => b.GroupId == groupId);
        if (milestoneId is Guid filterId)
        {
            backlogQuery =
                from b in backlogQuery
                join mi in db.MilestoneItems.AsNoTracking() on b.BacklogItemId equals mi.BacklogItemId
                where mi.MilestoneId == filterId
                select b;
        }

        var now = DateTime.UtcNow;
        var dueSoonThreshold = now.AddDays(7);

        var statusCounts = await backlogQuery.GroupBy(_ => 1).Select(g => new
        {
            Total = g.Count(),
            Planned = g.Count(b => b.Status == "planned"),
            Ready = g.Count(b => b.Status == "ready"),
            InProgress = g.Count(b => b.Status == "in_progress"),
            Blocked = g.Count(b => b.Status == "blocked"),
            Completed = g.Count(b => b.Status == "completed"),
            Archived = g.Count(b => b.Status == "archived"),
            Overdue = g.Count(b => b.DueDate != null && b.DueDate < now && b.Status != "completed" && b.Status != "archived"),
            DueSoon = g.Count(b => b.DueDate != null && b.DueDate >= now && b.DueDate <= dueSoonThreshold && b.Status != "completed" && b.Status != "archived")
        }).FirstOrDefaultAsync(ct) ?? new
        {
            Total = 0,
            Planned = 0,
            Ready = 0,
            InProgress = 0,
            Blocked = 0,
            Completed = 0,
            Archived = 0,
            Overdue = 0,
            DueSoon = 0
        };

        var columns = await db.Columns.AsNoTracking()
            .Where(c => c.Board.GroupId == groupId)
            .Select(c => new { c.ColumnId, c.ColumnName, c.IsDone })
            .ToListAsync(ct);

        var taskQuery = db.Tasks.AsNoTracking().Where(t => t.GroupId == groupId);
        if (milestoneId is Guid mid)
        {
            taskQuery =
                from t in taskQuery
                join mi in db.MilestoneItems.AsNoTracking() on t.BacklogItemId equals mi.BacklogItemId
                where mi.MilestoneId == mid
                select t;
        }

        var taskCounts = await taskQuery
            .GroupBy(t => t.ColumnId)
            .Select(g => new { ColumnId = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var columnProgress = columns.Select(col =>
        {
            var count = taskCounts.FirstOrDefault(x => x.ColumnId == col.ColumnId)?.Count ?? 0;
            return new ColumnProgressVm(col.ColumnId, col.ColumnName, col.IsDone, count);
        }).ToList();

        var milestoneQuery = db.Milestones.AsNoTracking().Where(m => m.GroupId == groupId);
        if (milestoneId is Guid mId)
        {
            milestoneQuery = milestoneQuery.Where(m => m.MilestoneId == mId);
        }

        var milestoneProgress = await milestoneQuery
            .Select(m => new
            {
                Milestone = m,
                Total = m.MilestoneItems.Count(),
                Completed = m.MilestoneItems.Count(mi => mi.BacklogItem.Status == "completed"),
                Items = m.MilestoneItems
                    .Select(mi => new
                    {
                        mi.BacklogItemId,
                        Title = mi.BacklogItem.Title,
                        Status = mi.BacklogItem.Status,
                        mi.BacklogItem.DueDate,
                        Task = mi.BacklogItem.Tasks
                            .OrderByDescending(t => t.UpdatedAt)
                            .Select(t => new { t.TaskId, t.Column.ColumnName, t.Column.IsDone })
                            .FirstOrDefault()
                    })
                    .ToList()
            })
            .OrderBy(m => m.Milestone.TargetDate)
            .ThenBy(m => m.Milestone.Name)
            .ToListAsync(ct);

        var milestoneVms = milestoneProgress.Select(x => new MilestoneProgressVm(
            x.Milestone.MilestoneId,
            x.Milestone.Name,
            x.Milestone.Status,
            x.Milestone.TargetDate,
            x.Total,
            x.Completed,
            CalculatePercent(x.Completed, x.Total),
            x.Items.Count == 0
                ? null
                : x.Items.Select(i => new MilestoneItemStatusVm(
                    i.BacklogItemId,
                    i.Title,
                    i.Status,
                    i.DueDate,
                    i.Task?.TaskId,
                    i.Task?.ColumnName,
                    i.Task?.IsDone
                )).ToList()
        )).ToList();

        var total = statusCounts.Total;
        var notStarted = statusCounts.Planned + statusCounts.Ready;
        var active = statusCounts.InProgress + statusCounts.Blocked;
        var remaining = Math.Max(0, total - statusCounts.Completed - statusCounts.Archived);

        var backlogSummary = new BacklogStatusSummary(
            total,
            statusCounts.Planned,
            statusCounts.Ready,
            statusCounts.InProgress,
            statusCounts.Blocked,
            statusCounts.Completed,
            statusCounts.Archived,
            notStarted,
            active,
            remaining,
            statusCounts.Overdue,
            statusCounts.DueSoon,
            CalculatePercent(statusCounts.Completed, total),
            CalculatePercent(active, total),
            CalculatePercent(notStarted, total),
            CalculatePercent(statusCounts.Blocked, total),
            CalculatePercent(statusCounts.Archived, total)
        );

        return new TaskReportVm(backlogSummary, columnProgress, milestoneVms);
    }

    private static string NormalizePriority(string? priority)
    {
        if (string.IsNullOrWhiteSpace(priority))
            return "low";

        var p = priority.Trim().ToLowerInvariant();
        if (p.Contains("high") || p.Contains("urgent") || p.Contains("p0") || p.Contains("p1"))
            return "high";
        if (p.Contains("medium") || p.Contains("p2"))
            return "medium";
        if (p.Contains("low") || p.Contains("p3"))
            return "low";
        return "low";
    }

    private static int WeightForPriority(string priority, MemberScoreWeightsVm weights)
        => priority switch
        {
            "high" => weights.High,
            "medium" => weights.Medium,
            _ => weights.Low
        };

    private sealed record TaskAssignmentRow(
        Guid UserId,
        DateTime AssignedAt,
        Guid TaskId,
        string Title,
        string? Priority,
        string? Status,
        DateTime UpdatedAt,
        bool IsDone
    );

    private IQueryable<BacklogProjection> BuildBacklogQuery(Guid groupId, Guid? backlogItemId = null)
    {
        var baseQuery = db.BacklogItems.AsNoTracking()
            .Where(b => b.GroupId == groupId);

        if (backlogItemId is Guid id)
            baseQuery = baseQuery.Where(b => b.BacklogItemId == id);

        return from b in baseQuery
               join owner in db.Users.AsNoTracking() on b.OwnerUserId equals owner.UserId into ownerJoin
               from owner in ownerJoin.DefaultIfEmpty()
               join t in db.Tasks.AsNoTracking() on b.BacklogItemId equals t.BacklogItemId into taskJoin
               from t in taskJoin.DefaultIfEmpty()
               join c in db.Columns.AsNoTracking() on t.ColumnId equals c.ColumnId into columnJoin
               from c in columnJoin.DefaultIfEmpty()
               join mi in db.MilestoneItems.AsNoTracking() on b.BacklogItemId equals mi.BacklogItemId into milestoneJoin
               from mi in milestoneJoin.DefaultIfEmpty()
               join m in db.Milestones.AsNoTracking() on mi.MilestoneId equals m.MilestoneId into milestoneDetailJoin
               from m in milestoneDetailJoin.DefaultIfEmpty()
               select new BacklogProjection(
                   b.BacklogItemId,
                   b.GroupId,
                   b.Title,
                   b.Description,
                   b.Status,
                   b.Priority,
                   b.Category,
                   b.StoryPoints,
                   b.OwnerUserId,
                   owner != null ? owner.DisplayName : null,
                   b.DueDate,
                   t != null ? t.TaskId : null,
                   c != null ? c.ColumnId : null,
                   c != null ? c.ColumnName : null,
                   c != null && c.IsDone,
                   m != null ? m.MilestoneId : null,
                   m != null ? m.Name : null,
                   b.CreatedAt,
                   b.UpdatedAt
               );
    }

    private static BacklogItemVm MapToVm(BacklogProjection row)
        => new(
            row.BacklogItemId,
            row.GroupId,
            row.Title,
            row.Description,
            row.Status,
            row.Priority,
            row.Category,
            row.StoryPoints,
            row.OwnerUserId,
            row.OwnerName,
            row.DueDate,
            row.LinkedTaskId,
            row.ColumnId,
            row.ColumnName,
            row.ColumnIsDone,
            row.MilestoneId,
            row.MilestoneName,
            row.CreatedAt,
            row.UpdatedAt
        );

    private static int StatusOrder(string status) => status switch
    {
        "planned" => 1,
        "ready" => 2,
        "in_progress" => 3,
        "blocked" => 4,
        "completed" => 5,
        "archived" => 6,
        _ => 7
    };

    public async Task<MilestoneOverdueActionsVm?> GetMilestoneOverdueActionsAsync(Guid milestoneId, Guid groupId, CancellationToken ct)
    {
        var milestone = await db.Milestones.AsNoTracking()
            .Where(m => m.MilestoneId == milestoneId && m.GroupId == groupId)
            .FirstOrDefaultAsync(ct);

        if (milestone is null)
            return null;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var isOverdue = milestone.TargetDate.HasValue && milestone.TargetDate.Value < today;

        // Lấy tất cả hạng mục backlog trong cột mốc
        var milestoneItems = await db.MilestoneItems.AsNoTracking()
            .Where(mi => mi.MilestoneId == milestoneId)
            .Select(mi => new
            {
                mi.BacklogItemId,
                BacklogItem = mi.BacklogItem,
                Task = mi.BacklogItem.Tasks
                    .OrderByDescending(t => t.UpdatedAt)
                    .Select(t => new { t.TaskId, t.Column.ColumnName, t.Column.IsDone, t.DueDate })
                    .FirstOrDefault()
            })
            .ToListAsync(ct);

        var nowUtc = DateTime.UtcNow;
        var milestoneTargetDateUtc = milestone.TargetDate.HasValue
            ? milestone.TargetDate.Value.ToDateTime(TimeOnly.MinValue)
            : (DateTime?)null;

        var overdueBacklogItems = new List<OverdueBacklogItemVm>();
        var tasksDueAfter = new List<TaskDueAfterMilestoneVm>();
        var completedCount = 0;
        var incompleteCount = 0;
        var overdueCount = 0;

        foreach (var item in milestoneItems)
        {
            var isCompleted = string.Equals(item.BacklogItem.Status, "completed", StringComparison.OrdinalIgnoreCase)
                || string.Equals(item.BacklogItem.Status, "archived", StringComparison.OrdinalIgnoreCase);
            var isTaskDone = item.Task?.IsDone ?? false;
            var isItemDone = isCompleted || isTaskDone;

            if (isItemDone)
            {
                completedCount++;
            }
            else
            {
                incompleteCount++;

                // Kiểm tra hạng mục backlog quá hạn
                if (item.BacklogItem.DueDate.HasValue && item.BacklogItem.DueDate.Value < nowUtc)
                {
                    overdueCount++;
                    overdueBacklogItems.Add(new OverdueBacklogItemVm(
                        item.BacklogItemId,
                        item.BacklogItem.Title,
                        item.BacklogItem.DueDate,
                        item.BacklogItem.Status,
                        item.Task?.TaskId,
                        item.Task?.ColumnName,
                        item.Task?.IsDone
                    ));
                }

                // Kiểm tra công việc có due_date sau target_date của cột mốc
                if (milestoneTargetDateUtc.HasValue && item.Task?.DueDate.HasValue == true
                    && item.Task.DueDate.Value > milestoneTargetDateUtc.Value)
                {
                    tasksDueAfter.Add(new TaskDueAfterMilestoneVm(
                        item.BacklogItemId,
                        item.BacklogItem.Title,
                        item.Task.DueDate,
                        item.Task.TaskId,
                        item.Task.ColumnName
                    ));
                }
            }
        }

        return new MilestoneOverdueActionsVm(
            milestone.MilestoneId,
            milestone.Name,
            milestone.TargetDate,
            isOverdue,
            milestoneItems.Count,
            completedCount,
            incompleteCount,
            overdueCount,
            tasksDueAfter.Count,
            overdueBacklogItems,
            tasksDueAfter
        );
    }

    public async Task<TimelineVm> GetTimelineAsync(Guid groupId, DateOnly? startDate, DateOnly? endDate, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        DateOnly actualStartDate;
        DateOnly actualEndDate;
        bool filterByDate = startDate.HasValue || endDate.HasValue;

        if (filterByDate)
        {
            actualStartDate = startDate ?? DateOnly.MinValue;
            actualEndDate = endDate ?? DateOnly.MaxValue;
        }
        else
        {
            // Nếu không lọc theo ngày thì lấy tất cả
            actualStartDate = DateOnly.MinValue;
            actualEndDate = DateOnly.MaxValue;
        }

        // Lấy các cột mốc
        var milestonesQuery = db.Milestones.AsNoTracking()
            .Where(m => m.GroupId == groupId);

        if (filterByDate)
        {
            milestonesQuery = milestonesQuery.Where(m => 
                m.TargetDate == null || (m.TargetDate >= actualStartDate && m.TargetDate <= actualEndDate));
        }

        var milestones = await milestonesQuery
            .Select(m => new
            {
                m.MilestoneId,
                m.Name,
                m.Status,
                m.TargetDate,
                m.CompletedAt,
                m.Description,
                Total = m.MilestoneItems.Count(),
                Completed = m.MilestoneItems.Count(mi => mi.BacklogItem.Status == "completed")
            })
            .ToListAsync(ct);

        var todayDateOnly = DateOnly.FromDateTime(DateTime.UtcNow);
        var milestoneVms = milestones.Select(m => new TimelineMilestoneVm(
            m.MilestoneId,
            m.Name,
            m.Status,
            m.TargetDate,
            m.CompletedAt,
            m.Description,
            m.Total,
            m.Completed,
            CalculatePercent(m.Completed, m.Total),
            m.TargetDate.HasValue && m.TargetDate.Value < todayDateOnly && m.Status != "completed" && m.Status != "archived"
        )).ToList();

        // Lấy tasks với due_date trong range
        var nowUtc = DateTime.UtcNow;
        DateTime? startUtc = filterByDate 
            ? DateTime.SpecifyKind(actualStartDate.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc)
            : null;
        DateTime? endUtc = filterByDate
            ? DateTime.SpecifyKind(actualEndDate.ToDateTime(TimeOnly.MaxValue), DateTimeKind.Utc)
            : null;

        var tasksQuery = db.Tasks.AsNoTracking()
            .Where(t => t.GroupId == groupId);

        if (filterByDate && startUtc.HasValue && endUtc.HasValue)
        {
            tasksQuery = tasksQuery.Where(t => t.DueDate == null || (t.DueDate >= startUtc.Value && t.DueDate <= endUtc.Value));
        }

        var tasks = await (
            from t in tasksQuery
            join c in db.Columns.AsNoTracking() on t.ColumnId equals c.ColumnId
            join mi in db.MilestoneItems.AsNoTracking() on t.BacklogItemId equals mi.BacklogItemId into milestoneJoin
            from mi in milestoneJoin.DefaultIfEmpty()
            join m in db.Milestones.AsNoTracking() on mi.MilestoneId equals m.MilestoneId into milestoneDetailJoin
            from m in milestoneDetailJoin.DefaultIfEmpty()
            select new
            {
                t.TaskId,
                t.BacklogItemId,
                t.Title,
                t.Priority,
                t.DueDate,
                t.Status,
                t.ColumnId,
                ColumnName = c.ColumnName,
                ColumnIsDone = c.IsDone,
                MilestoneId = m != null ? (Guid?)m.MilestoneId : null,
                MilestoneName = m != null ? m.Name : null
            }
        ).ToListAsync(ct);

        var taskIds = tasks.Select(t => t.TaskId).ToList();
        var taskAssignments = await db.TaskAssignments.AsNoTracking()
            .Where(ta => taskIds.Contains(ta.TaskId))
            .GroupBy(ta => ta.TaskId)
            .Select(g => new { TaskId = g.Key, AssigneeIds = g.Select(ta => ta.UserId).ToList() })
            .ToListAsync(ct);

        var assignmentMap = taskAssignments.ToDictionary(a => a.TaskId, a => a.AssigneeIds);

        var taskVms = tasks.Select(t => new TimelineTaskVm(
            t.TaskId,
            t.BacklogItemId,
            t.Title,
            t.Priority,
            t.DueDate,
            t.Status,
            t.ColumnId,
            t.ColumnName,
            t.ColumnIsDone,
            t.MilestoneId,
            t.MilestoneName,
            assignmentMap.TryGetValue(t.TaskId, out var assignees) ? assignees : Array.Empty<Guid>()
        )).ToList();

        // Lấy backlog items với due_date trong range (chưa có task hoặc task chưa done)
        var backlogItemsQuery = db.BacklogItems.AsNoTracking()
            .Where(b => b.GroupId == groupId
                && b.Status != "archived"
                && (b.Tasks.Count == 0 || b.Tasks.Any(t => !t.Column.IsDone))); // Chỉ lấy items chưa có task hoặc task chưa done

        if (filterByDate && startUtc.HasValue && endUtc.HasValue)
        {
            backlogItemsQuery = backlogItemsQuery.Where(b => b.DueDate == null || (b.DueDate >= startUtc.Value && b.DueDate <= endUtc.Value));
        }

        var backlogItems = await backlogItemsQuery
            .Select(b => new
            {
                b.BacklogItemId,
                b.Title,
                b.Status,
                b.Priority,
                b.DueDate,
                OwnerUserId = b.OwnerUserId,
                OwnerName = b.OwnerUser != null ? b.OwnerUser.DisplayName : null,
                MilestoneId = b.MilestoneItems.Select(mi => (Guid?)mi.MilestoneId).FirstOrDefault(),
                MilestoneName = b.MilestoneItems.Select(mi => mi.Milestone.Name).FirstOrDefault(),
                LinkedTaskId = b.Tasks.Select(t => (Guid?)t.TaskId).FirstOrDefault()
            })
            .Distinct()
            .ToListAsync(ct);

        var backlogItemVms = backlogItems.Select(b => new TimelineBacklogItemVm(
            b.BacklogItemId,
            b.Title,
            b.Status,
            b.Priority,
            b.DueDate,
            b.OwnerUserId,
            b.OwnerName,
            b.MilestoneId,
            b.MilestoneName,
            b.LinkedTaskId,
            b.DueDate.HasValue && b.DueDate.Value < nowUtc && b.Status != "completed" && b.Status != "archived"
        )).ToList();

        // Nếu không filter theo date, trả về range thực tế của dữ liệu
        var allDates = milestoneVms.Where(m => m.TargetDate.HasValue).Select(m => m.TargetDate!.Value)
            .Concat(taskVms.Where(t => t.DueDate.HasValue).Select(t => DateOnly.FromDateTime(t.DueDate!.Value)))
            .Concat(backlogItemVms.Where(b => b.DueDate.HasValue).Select(b => DateOnly.FromDateTime(b.DueDate!.Value)))
            .ToList();

        var finalStartDate = filterByDate 
            ? actualStartDate 
            : (allDates.Any() ? allDates.Min() : today);
        
        var finalEndDate = filterByDate 
            ? actualEndDate 
            : (allDates.Any() ? allDates.Max() : today);

        return new TimelineVm(
            finalStartDate,
            finalEndDate,
            milestoneVms,
            taskVms,
            backlogItemVms
        );
    }

    private static decimal CalculatePercent(int completed, int total)
        => total == 0 ? 0 : Math.Round((decimal)completed / total * 100m, 2);

    private sealed record BacklogProjection(
        Guid BacklogItemId,
        Guid GroupId,
        string Title,
        string? Description,
        string Status,
        string? Priority,
        string? Category,
        int? StoryPoints,
        Guid? OwnerUserId,
        string? OwnerName,
        DateTime? DueDate,
        Guid? LinkedTaskId,
        Guid? ColumnId,
        string? ColumnName,
        bool ColumnIsDone,
        Guid? MilestoneId,
        string? MilestoneName,
        DateTime CreatedAt,
        DateTime UpdatedAt
    );
}
