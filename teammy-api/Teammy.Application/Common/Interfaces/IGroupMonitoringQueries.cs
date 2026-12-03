using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IGroupMonitoringQueries
{
    Task<IReadOnlyList<GroupMonitoringSnapshot>> ListOpenGroupSnapshotsAsync(Guid semesterId, DateTime utcNow, CancellationToken ct);
    Task<IReadOnlyList<StaleMentorInvitationDto>> ListStaleMentorInvitationsAsync(Guid semesterId, DateTime olderThan,
        DateTime utcNow, CancellationToken ct);
    Task<UnassignedStudentsPageDto> ListUnassignedStudentsAsync(Guid semesterId, int page, int pageSize, CancellationToken ct);
}
