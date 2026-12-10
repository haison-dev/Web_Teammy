using Teammy.Application.Deliverables.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IDeliverableRepository
{
    Task<Guid> CreateRequirementAsync(Guid milestoneId, DeliverableRequirementModel model, CancellationToken ct);
    Task UpdateRequirementAsync(Guid requirementId, DeliverableRequirementModel model, CancellationToken ct);
    Task DeleteRequirementAsync(Guid requirementId, CancellationToken ct);
    /// <summary>Thêm lần nộp mới (số lần nộp = lớn nhất hiện có của nhóm + 1) cùng các tệp đính kèm.</summary>
    Task<Guid> AddSubmissionAsync(Guid requirementId, Guid groupId, Guid submittedBy, string? note, string? linkUrl,
        IReadOnlyList<StoredDeliverableFile> files, CancellationToken ct);
}
