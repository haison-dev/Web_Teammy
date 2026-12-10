using Teammy.Application.Deliverables.Dtos;

namespace Teammy.Application.Deliverables.Services;

public interface IDeliverableService
{
    Task<DeliverableOverviewDto> GetOverviewAsync(Guid semesterId, CancellationToken ct);
    Task<DeliverableRequirementDto> CreateRequirementAsync(Guid milestoneId, DeliverableRequirementRequest req, CancellationToken ct);
    Task<DeliverableRequirementDto> UpdateRequirementAsync(Guid requirementId, DeliverableRequirementRequest req, CancellationToken ct);
    Task DeleteRequirementAsync(Guid requirementId, CancellationToken ct);
    Task<IReadOnlyList<GroupDeliverableDto>> ListForGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task<DeliverableSubmissionDto> SubmitAsync(Guid groupId, Guid requirementId, Guid userId, SubmitDeliverableInput input, CancellationToken ct);
    Task<DeliverableFileContent> OpenFileAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct);
}
