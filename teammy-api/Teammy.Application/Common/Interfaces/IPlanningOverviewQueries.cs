using Teammy.Application.Announcements.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IPlanningOverviewQueries
{
    Task<IReadOnlyList<UnassignedStudentSnapshot>> ListUnassignedStudentsAsync(Guid semesterId, Guid? majorId, CancellationToken ct);
    Task<IReadOnlyList<GroupOverviewSnapshot>> ListGroupsWithoutTopicAsync(Guid semesterId, CancellationToken ct);
}
