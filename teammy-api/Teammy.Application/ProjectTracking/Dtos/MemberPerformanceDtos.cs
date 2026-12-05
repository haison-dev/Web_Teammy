namespace Teammy.Application.ProjectTracking.Dtos;

/// <summary>Khoảng thời gian đánh giá; bỏ trống thì tính toàn bộ.</summary>
public sealed record MemberPerformanceQuery(DateOnly? From, DateOnly? To);

// Dữ liệu thô từ tầng truy vấn.
public sealed record PerformanceMemberRow(Guid UserId, string Name, string? AvatarUrl, bool IsLeader);
public sealed record PerformanceAssigneeRow(Guid UserId, DateTime AssignedAt);
public sealed record PerformanceTaskRow(
    Guid TaskId,
    string Title,
    string? Priority,
    int? StoryPoints,
    DateTime? DueDate,
    DateTime? CompletedAt,
    string ColumnName,
    bool IsDone,
    IReadOnlyList<PerformanceAssigneeRow> Assignees);
public sealed record PerformanceCommentRow(Guid UserId, DateTime CreatedAt);
public sealed record MemberPerformanceData(
    IReadOnlyList<PerformanceMemberRow> Members,
    IReadOnlyList<PerformanceTaskRow> Tasks,
    IReadOnlyList<PerformanceCommentRow> Comments);

// Kết quả.
public sealed record MemberPerformanceReportVm(
    DateOnly? From,
    DateOnly? To,
    TeamPerformanceVm Team,
    IReadOnlyList<MemberPerformanceVm> Members);

public sealed record TeamPerformanceVm(
    int TaskCount,
    int CompletedCount,
    decimal WorkloadPoints,
    decimal DeliveredPoints,
    int CompletionPercent,
    int? OnTimePercent,
    int UnassignedOpenTasks);

public sealed record MemberPerformanceVm(
    Guid MemberId,
    string Name,
    string? AvatarUrl,
    bool IsLeader,
    /// <summary>Điểm 0–100; null khi chưa được giao việc nào trong khoảng thời gian.</summary>
    int? Score,
    /// <summary>excellent | good | fair | needs_improvement | no_data</summary>
    string Level,
    int AssignedCount,
    int CompletedCount,
    int InProgressCount,
    int OverdueCount,
    /// <summary>Tổng điểm độ phức tạp của việc được giao (việc nhiều người làm thì chia đều).</summary>
    decimal WorkloadPoints,
    decimal DeliveredPoints,
    /// <summary>Phần trăm điểm đã hoàn thành trên điểm được giao.</summary>
    int CompletionPercent,
    /// <summary>Phần trăm việc có hạn được làm xong đúng hạn; null khi chưa có việc nào có hạn.</summary>
    int? OnTimePercent,
    /// <summary>Phần trăm đóng góp vào tổng điểm đã hoàn thành của nhóm.</summary>
    int ContributionPercent,
    int CommentCount,
    IReadOnlyList<string> Notes,
    IReadOnlyList<MemberPerformanceTaskVm> Tasks);

public sealed record MemberPerformanceTaskVm(
    Guid TaskId,
    string Title,
    string Priority,
    /// <summary>Điểm độ phức tạp của cả công việc.</summary>
    int Complexity,
    /// <summary>story_points | priority</summary>
    string ComplexitySource,
    int AssigneeCount,
    string ColumnName,
    bool IsDone,
    DateTime? DueDate,
    DateTime? CompletedAt,
    /// <summary>on_time | late | overdue | no_due | pending</summary>
    string Timeliness);
