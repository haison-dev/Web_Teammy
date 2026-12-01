using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Skills.Dtos;

namespace Teammy.Application.Skills.Services;

public sealed class SkillDictionaryService(
    ISkillDictionaryReadOnlyQueries read,
    ISkillDictionaryWriteRepository write,
    ISpreadsheetService spreadsheets) : ISkillDictionaryService
{
    public Task<IReadOnlyList<SkillDictionaryDto>> ListAsync(string? role, string? major, CancellationToken ct)
    {
        var normalizedRole = NormalizeOptional(role);
        var normalizedMajor = NormalizeOptional(major);
        return read.ListAsync(normalizedRole, normalizedMajor, ct);
    }

    public async Task<SkillDictionaryDto> GetByTokenAsync(string token, CancellationToken ct)
    {
        var normalizedToken = NormalizeRequired(token, nameof(token));
        var dto = await read.GetByTokenAsync(normalizedToken, ct);
        return dto ?? throw new NotFoundException("Không tìm thấy kỹ năng.");
    }

    public async Task<SkillDictionaryDto> CreateAsync(CreateSkillDictionaryRequest request, CancellationToken ct)
    {
        if (request is null) throw new BadRequestException("Vui lòng gửi dữ liệu yêu cầu.");

        var token = NormalizeRequired(request.Token, nameof(request.Token));
        var role = NormalizeRequired(request.Role, nameof(request.Role));
        var major = NormalizeRequired(request.Major, nameof(request.Major));
        var aliases = NormalizeAliases(request.Aliases);

        if (await write.TokenExistsAsync(token, ct))
            throw new ConflictException("Mã kỹ năng đã tồn tại.");

        await EnsureAliasesAvailableAsync(token, aliases, ct);
        await write.CreateAsync(token, role, major, aliases, ct);
        return await GetByTokenAsync(token, ct);
    }

    public async Task<SkillDictionaryDto> UpdateAsync(string token, UpdateSkillDictionaryRequest request, CancellationToken ct)
    {
        if (request is null) throw new BadRequestException("Vui lòng gửi dữ liệu yêu cầu.");

        var normalizedToken = NormalizeRequired(token, nameof(token));
        var role = NormalizeRequired(request.Role, nameof(request.Role));
        var major = NormalizeRequired(request.Major, nameof(request.Major));
        var aliases = NormalizeAliases(request.Aliases);

        if (!await write.TokenExistsAsync(normalizedToken, ct))
            throw new NotFoundException("Không tìm thấy kỹ năng.");

        await EnsureAliasesAvailableAsync(normalizedToken, aliases, ct);
        await write.UpdateAsync(normalizedToken, role, major, aliases, ct);
        return await GetByTokenAsync(normalizedToken, ct);
    }

    public async Task DeleteAsync(string token, CancellationToken ct)
    {
        var normalizedToken = NormalizeRequired(token, nameof(token));

        if (!await write.TokenExistsAsync(normalizedToken, ct))
            throw new NotFoundException("Không tìm thấy kỹ năng.");

        await write.DeleteAsync(normalizedToken, ct);
    }

    public byte[] BuildTemplate()
        => spreadsheets.CreateTemplate("Skills",
            ["Token", "Role", "Major", "Aliases"],
            ["aspnet-core", "Backend", "Software Engineering", "ASP.NET Core; .NET"]);

    public async Task<ImportResultDto> ImportAsync(Stream workbook, CancellationToken ct)
    {
        var errors = new List<ImportErrorDto>();
        var seenTokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var seenAliases = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var total = 0;
        var created = 0;
        var updated = 0;

        foreach (var row in spreadsheets.ReadRows(workbook, "Token", "Role", "Major"))
        {
            var token = row["Token"];
            var role = row["Role"];
            var major = row["Major"];
            if (token.Length == 0 && role.Length == 0 && major.Length == 0)
                continue;

            total++;
            if (token.Length == 0 || role.Length == 0 || major.Length == 0)
            {
                errors.Add(new ImportErrorDto(row.Number, "Vui lòng nhập Token, Role và Major."));
                continue;
            }

            if (!seenTokens.Add(token))
            {
                errors.Add(new ImportErrorDto(row.Number, $"Token bị trùng trong tệp: {token}"));
                continue;
            }

            var aliases = ParseAliases(row["Aliases"]);
            var taken = aliases.FirstOrDefault(alias => seenAliases.ContainsKey(alias));
            if (taken is not null)
            {
                errors.Add(new ImportErrorDto(row.Number, $"Tên gọi khác '{taken}' đã được token '{seenAliases[taken]}' dùng trong tệp."));
                continue;
            }
            foreach (var alias in aliases)
                seenAliases[alias] = token;

            try
            {
                if (await write.TokenExistsAsync(token, ct))
                {
                    await UpdateAsync(token, new UpdateSkillDictionaryRequest(role, major, aliases), ct);
                    updated++;
                }
                else
                {
                    await CreateAsync(new CreateSkillDictionaryRequest(token, role, major, aliases), ct);
                    created++;
                }
            }
            catch (AppException ex)
            {
                errors.Add(new ImportErrorDto(row.Number, ex.Message));
            }
        }

        return new ImportResultDto(total, created, updated, 0, errors, []);
    }

    private static IReadOnlyList<string> ParseAliases(string raw)
        => raw.Split([',', ';', '|'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    private static string NormalizeRequired(string value, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new BadRequestException($"Vui lòng nhập {paramName}.");
        return value.Trim();
    }

    private static string? NormalizeOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static IReadOnlyList<string> NormalizeAliases(IReadOnlyList<string>? aliases)
    {
        if (aliases is null || aliases.Count == 0)
            return Array.Empty<string>();

        var normalized = new List<string>();
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var alias in aliases)
        {
            if (string.IsNullOrWhiteSpace(alias))
                continue;

            var trimmed = alias.Trim();
            if (set.Add(trimmed))
                normalized.Add(trimmed);
        }

        return normalized;
    }

    private async Task EnsureAliasesAvailableAsync(string token, IReadOnlyList<string> aliases, CancellationToken ct)
    {
        foreach (var alias in aliases)
        {
            var existing = await read.GetTokenByAliasAsync(alias, ct);
            if (existing is null)
                continue;

            if (!string.Equals(existing, token, StringComparison.OrdinalIgnoreCase))
                throw new ConflictException($"Tên gọi khác đã được token này sử dụng: {existing}.");
        }
    }
}
