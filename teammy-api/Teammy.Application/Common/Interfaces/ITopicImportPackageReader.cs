using Teammy.Application.Topics.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface ITopicImportPackageReader
{
    Task<byte[]> BuildTemplateAsync(CancellationToken ct);
    IAsyncEnumerable<TopicImportPackageRow> ReadRowsAsync(Stream package, CancellationToken ct);
}
