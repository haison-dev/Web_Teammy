using Teammy.Application.Activity.Dtos;

namespace Teammy.Application.Activity.Services;

public interface IActivityLogService
{
    Task<ActivityLogDto> LogAsync(ActivityLogCreateRequest request, CancellationToken ct);
    Task<IReadOnlyList<ActivityLogDto>> GetRecentAsync(ActivityLogListRequest request, CancellationToken ct);
}
