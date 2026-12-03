using Teammy.Application.ProjectTracking.Dtos;

namespace Teammy.Application.ProjectTracking.Services;

public interface IProjectTrackingService
{
    Task<IReadOnlyList<BacklogItemVm>> ListBacklogAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task<Guid> CreateBacklogItemAsync(Guid groupId, Guid currentUserId, CreateBacklogItemRequest req, CancellationToken ct);
    Task UpdateBacklogItemAsync(Guid groupId, Guid backlogItemId, Guid currentUserId, UpdateBacklogItemRequest req, CancellationToken ct);
    Task ArchiveBacklogItemAsync(Guid groupId, Guid backlogItemId, Guid currentUserId, CancellationToken ct);
    Task<Guid> PromoteBacklogItemAsync(Guid groupId, Guid backlogItemId, Guid currentUserId, PromoteBacklogItemRequest req, CancellationToken ct);
    Task<IReadOnlyList<MilestoneVm>> ListMilestonesAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task<Guid> CreateMilestoneAsync(Guid groupId, Guid currentUserId, CreateMilestoneRequest req, CancellationToken ct);
    Task UpdateMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, UpdateMilestoneRequest req, CancellationToken ct);
    Task DeleteMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, CancellationToken ct);
    Task AssignMilestoneItemsAsync(Guid groupId, Guid milestoneId, Guid currentUserId, AssignMilestoneItemsRequest req, CancellationToken ct);
    Task RemoveMilestoneItemAsync(Guid groupId, Guid milestoneId, Guid backlogItemId, Guid currentUserId, CancellationToken ct);
    Task<ProjectReportVm> GetProjectReportAsync(Guid groupId, Guid currentUserId, Guid? milestoneId, CancellationToken ct);
    /// <summary>Đánh giá hiệu suất từng thành viên theo công việc được giao, độ phức tạp và tiến độ hoàn thành.</summary>
    Task<MemberPerformanceReportVm> GetMemberPerformanceAsync(Guid groupId, Guid currentUserId, MemberPerformanceQuery query, CancellationToken ct);
    Task<MilestoneOverdueActionsVm> GetMilestoneOverdueActionsAsync(Guid groupId, Guid milestoneId, Guid currentUserId, CancellationToken ct);
    Task<MilestoneActionResultVm> ExtendMilestoneAsync(Guid groupId, Guid milestoneId, Guid currentUserId, ExtendMilestoneRequest req, CancellationToken ct);
    Task<MilestoneActionResultVm> MoveMilestoneTasksAsync(Guid groupId, Guid milestoneId, Guid currentUserId, MoveMilestoneTasksRequest req, CancellationToken ct);
    Task<TimelineVm> GetTimelineAsync(Guid groupId, Guid currentUserId, DateOnly? startDate, DateOnly? endDate, CancellationToken ct);
}
