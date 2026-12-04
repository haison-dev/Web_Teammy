using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Groups.Services;
using Teammy.Application.Authorization.Services;
using Teammy.Application.Moderation;
using Teammy.Domain.Authorization;
using Teammy.Application.Todos.Dtos;

namespace Teammy.Application.Todos.Services;

/// <summary>
/// Gom các việc đang chờ người dùng từ nhiều nguồn (lời mời, đơn ứng tuyển, trạng thái nhóm, task) thành một danh sách,
/// để trang chủ chỉ cần một lời gọi thay vì frontend tự ghép từ 4–5 API.
/// </summary>
public sealed class TodoService(
    IGroupReadOnlyQueries groupQueries,
    IInvitationReadOnlyQueries invitationQueries,
    IKanbanReadOnlyQueries kanbanQueries,
    IGroupMonitoringService monitoring,
    IForumModerationRepository moderation,
    ISemesterReadOnlyQueries semesters,
    IPermissionService permissions) : ITodoService
{
    // Task đến hạn trong khoảng này (hoặc đã quá hạn) mới đưa lên trang chủ.
    private static readonly TimeSpan TaskDueWindow = TimeSpan.FromDays(7);

    private static readonly string[] ActiveMemberRoles = ["leader", "member"];

    public async Task<IReadOnlyList<TodoItemDto>> ListMyTodosAsync(Guid currentUserId, string role, CancellationToken ct)
    {
        if (role is RoleNames.Moderator or RoleNames.Admin)
            return await ListStaffTodosAsync(currentUserId, ct);

        var items = new List<TodoItemDto>();
        var semesterId = await groupQueries.GetActiveSemesterIdAsync(ct);

        await AddInvitationsAsync(items, currentUserId, semesterId, ct);

        // Truyền rõ học kỳ để query trả cả nhóm mình hướng dẫn (mentor), không chỉ nhóm mình là thành viên.
        var groups = await groupQueries.ListMyGroupsAsync(currentUserId, semesterId, ct);
        var memberGroups = groups
            .Where(g => ActiveMemberRoles.Contains(g.Role, StringComparer.OrdinalIgnoreCase) && !IsStatus(g, "closed"))
            .ToList();

        var hasPendingMemberInvite = items.Any(i => i.Kind == "invitation");
        if (role == RoleNames.Student && semesterId.HasValue && memberGroups.Count == 0 && !hasPendingMemberInvite)
        {
            items.Add(new TodoItemDto("no_group", "high", "Bạn chưa có nhóm",
                "Tạo nhóm mới hoặc ứng tuyển vào nhóm đang tuyển trên diễn đàn.", null, null, null, null, null));
        }

        foreach (var group in memberGroups)
        {
            if (IsRole(group, "leader"))
                await AddLeaderStepsAsync(items, group, ct);
            if (IsStatus(group, "active"))
                await AddDueTasksAsync(items, group, currentUserId, ct);
        }

        foreach (var group in groups.Where(g => IsRole(g, "mentor") && IsStatus(g, "pending_close")))
        {
            items.Add(new TodoItemDto("close_request", "high", $"{group.Name} xin đóng nhóm",
                "Xem lại tiến độ rồi chấp nhận hoặc từ chối yêu cầu đóng nhóm.", group.GroupId, group.Name, null, null, null));
        }

        return items
            .OrderBy(i => PriorityRank(i.Priority))
            .ThenBy(i => i.DueAt ?? DateTime.MaxValue)
            .ToList();
    }

    private async Task<IReadOnlyList<TodoItemDto>> ListStaffTodosAsync(Guid userId, CancellationToken ct)
    {
        var items = new List<TodoItemDto>();
        if (await permissions.HasAsync(userId, Permissions.Reports.Moderate, ct))
        {
            var count = await moderation.CountPendingAsync(ct);
            if (count > 0)
                items.Add(new TodoItemDto("report_pending", "high", $"{count} báo cáo chờ xử lý", null,
                    null, null, null, null, count));
        }

        if (!await permissions.HasAsync(userId, Permissions.Groups.Monitor, ct)
            || await semesters.GetActiveAsync(ct) is not { } semester)
            return items;

        var overview = await monitoring.GetOverviewAsync(semester.SemesterId, ct);
        foreach (var group in overview.Groups.Where(g => g.AwaitingActivation || g.UnderstaffedWithTopic))
            items.Add(new TodoItemDto("group_stalled", "high", $"Cần điều phối nhóm {group.Name}",
                $"{group.CurrentMembers}/{group.MaxMembers} thành viên", group.GroupId, group.Name, null, null, null));
        // Tài khoản bị admin vô hiệu hóa vẫn chiếm chỗ trong nhóm; moderator quyết định có loại khỏi nhóm hay không.
        foreach (var group in overview.Groups.Where(g => g.InactiveMembers > 0))
            items.Add(new TodoItemDto("inactive_member", "normal", $"Nhóm {group.Name} có tài khoản bị vô hiệu hóa",
                $"{group.InactiveMembers} thành viên không còn đăng nhập được nhưng vẫn chiếm chỗ trong nhóm.",
                group.GroupId, group.Name, null, null, group.InactiveMembers));

        if (semester.Policy is { } policy && DateOnly.FromDateTime(DateTime.UtcNow) >= policy.TeamSelfSelectEnd.AddDays(-7))
        {
            var students = await monitoring.ListUnassignedStudentsAsync(semester.SemesterId, 1, ct);
            if (students.Total > 0)
                items.Add(new TodoItemDto("students_unassigned", "high", $"{students.Total} sinh viên chưa có nhóm",
                    "Xem danh sách sinh viên trong kỳ hiện tại.", null, null, null, null, students.Total));
        }

        var mentorsAtCapacity = overview.MentorsAtCapacity.Count;
        if (mentorsAtCapacity > 0)
            items.Add(new TodoItemDto("mentors_at_capacity", "normal", $"{mentorsAtCapacity} mentor đã đủ suất",
                "Xem tải hướng dẫn trong kỳ hiện tại.", null, null, null, null, mentorsAtCapacity));
        return items;
    }

    private async Task AddInvitationsAsync(List<TodoItemDto> items, Guid userId, Guid? semesterId, CancellationToken ct)
    {
        var invitations = await invitationQueries.ListForUserAsync(userId, "pending", semesterId, null, ct);
        foreach (var inv in invitations)
        {
            if (inv.Type == "member")
            {
                items.Add(new TodoItemDto("invitation", "high", $"Lời mời vào nhóm {inv.GroupName}",
                    $"{inv.InvitedByName ?? "Trưởng nhóm"} mời bạn tham gia.", inv.GroupId, inv.GroupName, inv.InvitationId, inv.ExpiresAt, null));
            }
            else if (inv.Type == "mentor")
            {
                items.Add(new TodoItemDto("mentor_invitation", "high", $"{inv.GroupName} mời bạn hướng dẫn",
                    inv.TopicTitle is null ? null : $"Đề tài: {inv.TopicTitle}", inv.GroupId, inv.GroupName, inv.InvitationId, inv.ExpiresAt, null));
            }
        }
    }

    /// <summary>Các bước trưởng nhóm còn phải làm để nhóm được kích hoạt, theo đúng thứ tự quy trình.</summary>
    private async Task AddLeaderStepsAsync(List<TodoItemDto> items, MyGroupDto group, CancellationToken ct)
    {
        var pending = await groupQueries.GetUnifiedPendingAsync(group.GroupId, ct);
        var applications = pending.Count(p => p.Type == "application");
        if (applications > 0)
        {
            items.Add(new TodoItemDto("applications", "high", $"{applications} đơn ứng tuyển chờ duyệt",
                "Xem hồ sơ và chấp nhận hoặc từ chối.", group.GroupId, group.Name, null, null, applications));
        }

        if (!IsStatus(group, "recruiting")) return;

        var detail = await groupQueries.GetGroupAsync(group.GroupId, ct);
        if (detail is null) return;

        // Cùng điều kiện với GroupService.EvaluateActivationReadinessAsync: có đề tài, mentor đã nhận, đạt sĩ số tối thiểu.
        var hasMentor = detail.TopicId is not null && await groupQueries.GetMentorAsync(group.GroupId, ct) is not null;
        var policy = await semesters.GetPolicyAsync(detail.SemesterId, ct);
        var minimum = Math.Min(policy?.DesiredGroupSizeMin ?? group.MaxMembers, group.MaxMembers);
        var missingMembers = minimum - group.CurrentMembers;
        if (missingMembers > 0)
        {
            // Đã có đề tài và mentor thì thiếu người là thứ duy nhất chặn kích hoạt, nên nâng mức ưu tiên.
            items.Add(new TodoItemDto("recruit", hasMentor ? "high" : "normal", "Mời thêm thành viên",
                $"Nhóm đang có {group.CurrentMembers}/{group.MaxMembers} người, cần ít nhất {minimum} người mới xác nhận được nhóm.",
                group.GroupId, group.Name, null, null, missingMembers));
        }

        if (detail.TopicId is null)
        {
            var waitingMentor = pending.Any(p => p.Type == "mentor_invitation");
            items.Add(waitingMentor
                ? new TodoItemDto("wait_mentor", "low", "Đang chờ mentor phản hồi",
                    "Mentor của đề tài sẽ chấp nhận hoặc từ chối lời mời.", group.GroupId, group.Name, null, null, null)
                : new TodoItemDto("choose_topic", "high", "Chọn đề tài cho nhóm",
                    "Chọn một đề tài trong kho của học kỳ và gửi lời mời đến mentor.", group.GroupId, group.Name, null, null, null));
        }
        else if (hasMentor && missingMembers <= 0)
        {
            items.Add(new TodoItemDto("activate", "high", "Xác nhận nhóm",
                "Đã có đề tài và mentor. Xác nhận để khóa nhóm và bắt đầu làm đồ án.", group.GroupId, group.Name, null, null, null));
        }
    }

    private async Task AddDueTasksAsync(List<TodoItemDto> items, MyGroupDto group, Guid userId, CancellationToken ct)
    {
        var board = await kanbanQueries.GetBoardAsync(group.GroupId, null, null, null, ct);
        if (board is null) return;

        var limit = DateTime.UtcNow.Add(TaskDueWindow);
        var tasks = board.Columns
            .Where(c => !c.IsDone)
            .SelectMany(c => c.Tasks)
            .Where(t => t.DueDate is { } due && due <= limit && t.Assignees.Any(a => a.UserId == userId));

        foreach (var task in tasks)
        {
            var overdue = task.DueDate < DateTime.UtcNow;
            items.Add(new TodoItemDto("task_due", overdue ? "high" : "normal", task.Title,
                overdue ? "Đã quá hạn" : null, group.GroupId, group.Name, task.TaskId, task.DueDate, null));
        }
    }

    private static bool IsRole(MyGroupDto group, string role) => string.Equals(group.Role, role, StringComparison.OrdinalIgnoreCase);

    private static bool IsStatus(MyGroupDto group, string status) => string.Equals(group.Status, status, StringComparison.OrdinalIgnoreCase);

    private static int PriorityRank(string priority) => priority switch
    {
        "high" => 0,
        "normal" => 1,
        _ => 2,
    };
}
