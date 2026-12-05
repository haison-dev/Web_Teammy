using Teammy.Application.ProjectTracking.Dtos;

namespace Teammy.Application.ProjectTracking.Services;

/// <summary>
/// Đánh giá hiệu suất thành viên từ công việc trên bảng của nhóm.
///
/// Độ phức tạp của một công việc: story point của hạng mục backlog liên kết (nếu &gt; 0),
/// nếu không thì theo độ ưu tiên: cao 5, trung bình 3, thấp 1. Việc nhiều người làm thì điểm chia đều cho từng người.
///
/// Điểm 0–100 = 50 × đóng góp + 30 × hoàn thành + 20 × đúng hạn, trong đó:
/// - Đóng góp: điểm đã hoàn thành so với phần "chia đều" của nhóm (tổng điểm hoàn thành / số thành viên), tối đa 1.
/// - Hoàn thành: điểm đã hoàn thành / điểm được giao.
/// - Đúng hạn: việc có hạn làm xong đúng hạn / (việc có hạn đã xong + việc đang quá hạn); chưa có việc có hạn thì tính 1.
/// Thành viên chưa được giao việc nào thì không chấm điểm.
/// </summary>
public static class MemberPerformanceCalculator
{
    public const int HighPoints = 5;
    public const int MediumPoints = 3;
    public const int LowPoints = 1;

    private const decimal ContributionWeight = 50m;
    private const decimal CompletionWeight = 30m;
    private const decimal TimelinessWeight = 20m;

    public static MemberPerformanceReportVm Build(MemberPerformanceData data, DateOnly? from, DateOnly? to, DateOnly today)
    {
        var fromUtc = from?.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var toUtc = to?.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);

        // Công việc thuộc khoảng: được giao trước khi khoảng kết thúc và chưa xong trước khi khoảng bắt đầu.
        bool InRange(PerformanceTaskRow t, DateTime assignedAt)
            => (toUtc is null || assignedAt <= toUtc) && (fromUtc is null || t.CompletedAt is null || t.CompletedAt >= fromUtc);

        bool DoneInRange(PerformanceTaskRow t)
            => t.IsDone && t.CompletedAt is DateTime c && (fromUtc is null || c >= fromUtc) && (toUtc is null || c <= toUtc)
               || t.IsDone && t.CompletedAt is null && fromUtc is null && toUtc is null;

        var memberIds = data.Members.Select(m => m.UserId).ToHashSet();
        var perMember = data.Members.ToDictionary(m => m.UserId, _ => new List<(PerformanceTaskRow Task, decimal Share)>());

        foreach (var task in data.Tasks)
        {
            var assignees = task.Assignees.Where(a => memberIds.Contains(a.UserId)).ToList();
            if (assignees.Count == 0) continue;
            var share = (decimal)Complexity(task).Points / assignees.Count;
            foreach (var a in assignees.Where(a => InRange(task, a.AssignedAt)))
                perMember[a.UserId].Add((task, share));
        }

        var teamDelivered = perMember.Values.Sum(list => list.Where(x => DoneInRange(x.Task)).Sum(x => x.Share));
        var fairShare = data.Members.Count > 0 ? teamDelivered / data.Members.Count : 0m;

        var members = data.Members
            .Select(m => BuildMember(m, perMember[m.UserId], data.Comments, fromUtc, toUtc, today, teamDelivered, fairShare, DoneInRange))
            .OrderByDescending(m => m.Score ?? -1)
            .ThenBy(m => m.Name, StringComparer.CurrentCultureIgnoreCase)
            .ToList();

        // Số liệu chung của nhóm, đếm mỗi công việc một lần.
        var teamTasks = data.Tasks.Where(t => t.Assignees.Count == 0 || t.Assignees.Any(a => InRange(t, a.AssignedAt))).ToList();
        var teamDone = teamTasks.Where(DoneInRange).ToList();
        var teamWorkload = teamTasks.Sum(t => (decimal)Complexity(t).Points);
        var teamDonePoints = teamDone.Sum(t => (decimal)Complexity(t).Points);
        var (onTime, withDue) = CountTimeliness(teamTasks, today, DoneInRange);

        var team = new TeamPerformanceVm(
            teamTasks.Count,
            teamDone.Count,
            Math.Round(teamWorkload, 1),
            Math.Round(teamDonePoints, 1),
            Percent(teamDonePoints, teamWorkload),
            withDue == 0 ? null : Percent(onTime, withDue),
            teamTasks.Count(t => !t.IsDone && t.Assignees.Count == 0));

        return new MemberPerformanceReportVm(from, to, team, members);
    }

    private static MemberPerformanceVm BuildMember(
        PerformanceMemberRow member,
        List<(PerformanceTaskRow Task, decimal Share)> items,
        IReadOnlyList<PerformanceCommentRow> comments,
        DateTime? fromUtc,
        DateTime? toUtc,
        DateOnly today,
        decimal teamDelivered,
        decimal fairShare,
        Func<PerformanceTaskRow, bool> doneInRange)
    {
        var tasks = items.Select(x => x.Task).ToList();
        var done = items.Where(x => doneInRange(x.Task)).ToList();
        var open = items.Where(x => !x.Task.IsDone).ToList();
        var overdue = open.Count(x => IsOverdue(x.Task, today));

        var workload = items.Sum(x => x.Share);
        var delivered = done.Sum(x => x.Share);
        var (onTime, withDue) = CountTimeliness(tasks, today, doneInRange);

        var commentCount = comments.Count(c => c.UserId == member.UserId
            && (fromUtc is null || c.CreatedAt >= fromUtc) && (toUtc is null || c.CreatedAt <= toUtc));

        int? score = null;
        if (items.Count > 0)
        {
            var contribution = fairShare > 0 ? Math.Min(1m, delivered / fairShare) : 0m;
            var completion = workload > 0 ? delivered / workload : 0m;
            var timeliness = withDue > 0 ? (decimal)onTime / withDue : 1m;
            score = (int)Math.Round(ContributionWeight * contribution + CompletionWeight * completion + TimelinessWeight * timeliness);
        }

        var notes = new List<string>();
        if (items.Count == 0) notes.Add("Chưa được giao công việc nào.");
        if (overdue > 0) notes.Add($"Có {overdue} công việc đang quá hạn.");
        if (fairShare > 0 && delivered >= fairShare * 1.5m) notes.Add("Đóng góp nhiều hơn hẳn mức chia đều của nhóm.");
        if (items.Count > 0 && done.Count == 0) notes.Add("Chưa hoàn thành công việc nào.");

        return new MemberPerformanceVm(
            member.UserId,
            member.Name,
            member.AvatarUrl,
            member.IsLeader,
            score,
            LevelOf(score),
            tasks.Count,
            done.Count,
            open.Count,
            overdue,
            Math.Round(workload, 1),
            Math.Round(delivered, 1),
            Percent(delivered, workload),
            withDue == 0 ? null : Percent(onTime, withDue),
            Percent(delivered, teamDelivered),
            commentCount,
            notes,
            items
                .OrderBy(x => x.Task.IsDone)
                .ThenBy(x => x.Task.DueDate ?? DateTime.MaxValue)
                .Select(x => ToTaskVm(x.Task, today))
                .ToList());
    }

    private static MemberPerformanceTaskVm ToTaskVm(PerformanceTaskRow t, DateOnly today)
    {
        var (points, source) = Complexity(t);
        return new MemberPerformanceTaskVm(
            t.TaskId, t.Title, NormalizePriority(t.Priority), points, source, t.Assignees.Count,
            t.ColumnName, t.IsDone, t.DueDate, t.CompletedAt, TimelinessOf(t, today));
    }

    /// <summary>Đếm việc làm xong đúng hạn trên tổng việc có hạn đã xong hoặc đang quá hạn.</summary>
    private static (int OnTime, int Total) CountTimeliness(IEnumerable<PerformanceTaskRow> tasks, DateOnly today, Func<PerformanceTaskRow, bool> doneInRange)
    {
        int onTime = 0, total = 0;
        foreach (var t in tasks.DistinctBy(t => t.TaskId))
        {
            var state = TimelinessOf(t, today);
            if (state == "on_time" && doneInRange(t)) { onTime++; total++; }
            else if (state == "late" && doneInRange(t)) total++;
            else if (state == "overdue") total++;
        }
        return (onTime, total);
    }

    private static string TimelinessOf(PerformanceTaskRow t, DateOnly today)
    {
        if (t.DueDate is not DateTime due) return t.IsDone ? "no_due" : "pending";
        var dueDay = DateOnly.FromDateTime(due);
        if (t.IsDone)
        {
            // Dữ liệu cũ chưa có thời điểm hoàn thành thì coi như đúng hạn.
            if (t.CompletedAt is not DateTime completed) return "on_time";
            return DateOnly.FromDateTime(completed) <= dueDay ? "on_time" : "late";
        }
        return dueDay < today ? "overdue" : "pending";
    }

    private static bool IsOverdue(PerformanceTaskRow t, DateOnly today)
        => !t.IsDone && t.DueDate is DateTime due && DateOnly.FromDateTime(due) < today;

    private static (int Points, string Source) Complexity(PerformanceTaskRow t)
    {
        if (t.StoryPoints is int sp && sp > 0) return (sp, "story_points");
        return (NormalizePriority(t.Priority) switch
        {
            "high" => HighPoints,
            "low" => LowPoints,
            _ => MediumPoints
        }, "priority");
    }

    private static string NormalizePriority(string? priority)
    {
        var p = (priority ?? "").Trim().ToLowerInvariant();
        if (p.Contains("high") || p.Contains("urgent") || p.Contains("p0") || p.Contains("p1")) return "high";
        if (p.Contains("low") || p.Contains("p3")) return "low";
        return "medium";
    }

    private static string LevelOf(int? score) => score switch
    {
        null => "no_data",
        >= 85 => "excellent",
        >= 70 => "good",
        >= 50 => "fair",
        _ => "needs_improvement"
    };

    private static int Percent(decimal part, decimal whole) => whole <= 0 ? 0 : (int)Math.Round(part * 100m / whole);
}
