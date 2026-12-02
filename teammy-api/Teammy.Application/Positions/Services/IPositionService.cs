using Teammy.Application.Common.Dtos;
using Teammy.Application.Positions.Dtos;

namespace Teammy.Application.Positions.Services;

public interface IPositionService
{
    Task<IReadOnlyList<PositionDto>> ListByMajorAsync(Guid majorId, CancellationToken ct);
    Task<Guid> CreateAsync(Guid majorId, string positionName, CancellationToken ct);
    Task UpdateAsync(Guid positionId, Guid majorId, string positionName, CancellationToken ct);
    Task DeleteAsync(Guid positionId, CancellationToken ct);
    byte[] BuildTemplate();
    Task<ImportResultDto> ImportAsync(Stream workbook, CancellationToken ct);
}
