using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Groups.Services;

public interface IGroupMonitoringService
{
    Task<GroupMonitoringOverviewDto> GetOverviewAsync(Guid? semesterId, CancellationToken ct);
    Task<UnassignedStudentsPageDto> ListUnassignedStudentsAsync(Guid? semesterId, int page, CancellationToken ct);
}
