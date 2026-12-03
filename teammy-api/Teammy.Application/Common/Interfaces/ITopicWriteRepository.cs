using Teammy.Application.Topics.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface ITopicWriteRepository
{
    Task<Guid> CreateAsync(CreateTopicRequest req, Guid createdBy, CancellationToken ct);
    Task UpdateAsync(Guid topicId, UpdateTopicRequest req, CancellationToken ct);
    Task DeleteAsync(Guid topicId, CancellationToken ct);
    Task<bool> LockAsync(Guid topicId, CancellationToken ct);
    Task SetStatusAsync(Guid topicId, string status, CancellationToken ct);

    Task<(Guid topicId, bool created)> UpsertAsync(
        Guid semesterId,
        string title,
        string? description,
        string status,
        Guid? majorId,
        IReadOnlyList<string>? skills,
        Guid createdBy,
        CancellationToken ct);
}
