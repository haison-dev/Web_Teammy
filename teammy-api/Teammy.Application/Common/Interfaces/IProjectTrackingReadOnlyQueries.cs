using Teammy.Application.ProjectTracking.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IProjectTrackingReadOnlyQueries
{
    Task<IReadOnlyList<BacklogItemVm>> ListBacklogAsync(Guid groupId, CancellationToken ct);
    Task<BacklogItemVm?> GetBacklogItemAsync(Guid backlogItemId, Guid groupId, CancellationToken ct);
    Task<IReadOnlyList<MilestoneVm>> ListMilestonesAsync(Guid groupId, CancellationToken ct);
    Task<MilestoneVm?> GetMilestoneAsync(Guid milestoneId, CancellationToken ct);
    Task<ProjectReportVm> BuildProjectReportAsync(Guid groupId, Guid? milestoneId, CancellationToken ct);
    /// <summary>Dữ liệu thô để đánh giá thành viên: thành viên, công việc (kèm người được giao) và bình luận của nhóm.</summary>
    Task<MemberPerformanceData> GetMemberPerformanceDataAsync(Guid groupId, CancellationToken ct);
    Task<MilestoneOverdueActionsVm?> GetMilestoneOverdueActionsAsync(Guid milestoneId, Guid groupId, CancellationToken ct);
    Task<TimelineVm> GetTimelineAsync(Guid groupId, DateOnly? startDate, DateOnly? endDate, CancellationToken ct);
}
