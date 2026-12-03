using Teammy.Application.Common.Interfaces;
using Teammy.Application.Dashboard.Dtos;

namespace Teammy.Application.Dashboard.Services;

public sealed class DashboardService(IDashboardReadOnlyQueries queries) : IDashboardService
{
    public Task<SystemDashboardDto> GetSystemStatsAsync(CancellationToken ct) => queries.GetSystemStatsAsync(ct);

    public Task<DashboardStatsDto> GetStatsAsync(Guid? semesterId, CancellationToken ct)
        => queries.GetStatsAsync(semesterId, ct);

    public Task<ModeratorDashboardStatsDto> GetModeratorStatsAsync(Guid? semesterId, CancellationToken ct)
        => queries.GetModeratorStatsAsync(semesterId, ct);
}
