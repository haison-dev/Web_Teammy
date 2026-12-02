using Teammy.Application.Dashboard.Dtos;

namespace Teammy.Application.Dashboard.Services;

public interface IDashboardService
{
    Task<DashboardStatsDto> GetStatsAsync(Guid? semesterId, CancellationToken ct);
    Task<ModeratorDashboardStatsDto> GetModeratorStatsAsync(Guid? semesterId, CancellationToken ct);
}
