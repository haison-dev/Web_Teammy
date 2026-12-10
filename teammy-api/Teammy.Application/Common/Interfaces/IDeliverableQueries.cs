using Teammy.Application.Deliverables.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IDeliverableQueries
{
    /// <summary>Yêu cầu nộp của học kỳ, theo thứ tự mốc rồi SortOrder.</summary>
    Task<IReadOnlyList<DeliverableRequirementDto>> ListRequirementsAsync(Guid semesterId, CancellationToken ct);
    Task<DeliverableRequirementRecord?> GetRequirementAsync(Guid requirementId, CancellationToken ct);
    Task<IReadOnlyList<DeliverableGroupRef>> ListGroupsAsync(Guid semesterId, CancellationToken ct);
    Task<IReadOnlyList<DeliverableStatusRow>> ListLatestStatusesAsync(Guid semesterId, CancellationToken ct);
    /// <summary>Bài nộp của nhóm, mới nhất trước.</summary>
    Task<IReadOnlyList<DeliverableSubmissionRow>> ListSubmissionsAsync(Guid groupId, CancellationToken ct);
    Task<DeliverableSubmissionDto?> GetSubmissionAsync(Guid submissionId, CancellationToken ct);
    Task<bool> HasSubmissionAsync(Guid requirementId, Guid groupId, CancellationToken ct);
    Task<DeliverableFileRecord?> FindFileAsync(Guid fileId, CancellationToken ct);
}
