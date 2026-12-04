using Teammy.Application.Common.Interfaces;
using Teammy.Application.Dashboard.Dtos;

namespace Teammy.Application.Dashboard.Services;

public sealed class DashboardService(IDashboardReadOnlyQueries queries, IApiErrorCounter errors) : IDashboardService
{
    public async Task<SystemDashboardDto> GetSystemStatsAsync(CancellationToken ct)
        => (await queries.GetSystemStatsAsync(ct)) with { UnhandledErrorsSinceStartup = errors.UnhandledErrors };

    public Task<ModeratorDashboardStatsDto> GetModeratorStatsAsync(Guid? semesterId, CancellationToken ct)
        => queries.GetModeratorStatsAsync(semesterId, ct);
}
