using Teammy.Application.Common.Dtos;
using Teammy.Application.Skills.Dtos;

namespace Teammy.Application.Skills.Services;

public interface ISkillDictionaryService
{
    Task<IReadOnlyList<SkillDictionaryDto>> ListAsync(string? role, string? major, CancellationToken ct);
    Task<SkillDictionaryDto> GetByTokenAsync(string token, CancellationToken ct);
    Task<SkillDictionaryDto> CreateAsync(CreateSkillDictionaryRequest request, CancellationToken ct);
    Task<SkillDictionaryDto> UpdateAsync(string token, UpdateSkillDictionaryRequest request, CancellationToken ct);
    Task DeleteAsync(string token, CancellationToken ct);
    byte[] BuildTemplate();
    Task<ImportResultDto> ImportAsync(Stream workbook, CancellationToken ct);
}
