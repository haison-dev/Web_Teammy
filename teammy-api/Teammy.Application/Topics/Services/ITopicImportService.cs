using Teammy.Application.Topics.Dtos;

namespace Teammy.Application.Topics.Services;

public interface ITopicImportService
{
    Task<byte[]> BuildTemplateAsync(CancellationToken ct);
    Task<TopicImportResult> ImportAsync(Stream package, Guid currentUserId, CancellationToken ct);
    Task<TopicImportValidationResult> ValidateRowsAsync(
        IReadOnlyList<TopicImportPayloadRow> rows,
        CancellationToken ct);
}
