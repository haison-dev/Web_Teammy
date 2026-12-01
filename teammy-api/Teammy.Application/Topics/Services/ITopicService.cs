using Teammy.Application.Topics.Dtos;

namespace Teammy.Application.Topics.Services;

public interface ITopicService
{
    Task<IReadOnlyList<TopicListItemDto>> GetAllAsync(string? q, Guid? semesterId, string? status, Guid? majorId, string? ownedBy, Guid currentUserId, CancellationToken ct);
    Task<TopicDetailDto> GetByIdAsync(Guid id, CancellationToken ct);
    Task<Guid> CreateAsync(Guid currentUserId, CreateTopicRequest req, CancellationToken ct);
    Task UpdateAsync(Guid id, UpdateTopicRequest req, CancellationToken ct);
    Task DeleteAsync(Guid id, CancellationToken ct);
    Task<byte[]> BuildTemplateAsync(CancellationToken ct);
    Task<TopicImportResult> ImportAsync(Guid currentUserId, Stream package, string fileName, CancellationToken ct);
    Task<TopicImportValidationResult> ValidateImportAsync(TopicImportValidationRequest? request, CancellationToken ct);
}
