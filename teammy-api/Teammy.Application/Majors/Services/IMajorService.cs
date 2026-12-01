using Teammy.Application.Common.Dtos;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Majors.Services;

public interface IMajorService
{
    Task<IReadOnlyList<MajorDto>> ListAsync(CancellationToken ct);
    Task<MajorDto> GetAsync(Guid majorId, CancellationToken ct);
    Task<Guid> CreateAsync(string name, CancellationToken ct);
    Task UpdateAsync(Guid majorId, string name, CancellationToken ct);
    Task DeleteAsync(Guid majorId, CancellationToken ct);
    byte[] BuildTemplate();
    Task<ImportResultDto> ImportAsync(Stream workbook, CancellationToken ct);
}
