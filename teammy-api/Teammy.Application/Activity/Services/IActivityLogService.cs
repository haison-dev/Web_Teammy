using Teammy.Application.Activity.Dtos;

namespace Teammy.Application.Activity.Services;

public interface IActivityLogService
{
    Task<ActivityLogDto> LogAsync(ActivityLogCreateRequest request, CancellationToken ct);
    Task<IReadOnlyList<ActivityLogDto>> GetRecentAsync(ActivityLogListRequest request, CancellationToken ct);
    /// <summary>Nhật ký hoạt động của một nhóm, chỉ thành viên và mentor của nhóm xem được.</summary>
    Task<IReadOnlyList<ActivityLogDto>> GetGroupFeedAsync(Guid groupId, Guid currentUserId, ActivityLogListRequest request, CancellationToken ct);
}
