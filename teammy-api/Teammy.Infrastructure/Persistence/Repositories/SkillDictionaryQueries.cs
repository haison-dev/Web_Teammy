using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Skills.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class SkillDictionaryQueries : ISkillDictionaryReadOnlyQueries
{
    private readonly AppDbContext _db;

    public SkillDictionaryQueries(AppDbContext db) => _db = db;

    public async Task<IReadOnlyList<SkillDictionaryDto>> ListAsync(string? role, string? major, CancellationToken ct)
    {
        var query = _db.SkillDictionaries
            .AsNoTracking()
            .Include(x => x.SkillAliases)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(role))
        {
            var normalizedRole = role.Trim();
            query = query.Where(x => x.Role == normalizedRole);
        }

        if (!string.IsNullOrWhiteSpace(major))
        {
            var normalizedMajor = major.Trim();
            query = query.Where(x => x.Major == normalizedMajor);
        }

        var entities = await query
            .OrderBy(x => x.Token)
            .ToListAsync(ct);

        return entities
            .Select(Map)
            .ToList();
    }

    public async Task<SkillDictionaryDto?> GetByTokenAsync(string token, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(token))
            return null;

        var normalizedToken = token.Trim();

        var entity = await _db.SkillDictionaries
            .AsNoTracking()
            .Include(x => x.SkillAliases)
            .FirstOrDefaultAsync(x => x.Token == normalizedToken, ct);

        return entity is null ? null : Map(entity);
    }

    public async Task<string?> GetTokenByAliasAsync(string alias, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(alias))
            return null;

        var normalized = alias.Trim();
        return await _db.SkillAliases.AsNoTracking()
            .Where(x => x.Alias == normalized)
            .Select(x => x.Token)
            .FirstOrDefaultAsync(ct);
    }

    private static SkillDictionaryDto Map(Persistence.Models.SkillDictionary entity)
    {
        var aliases = entity.SkillAliases
            .OrderBy(a => a.Alias)
            .Select(a => a.Alias)
            .ToList();

        return new SkillDictionaryDto(
            entity.Token,
            entity.Role,
            entity.Major,
            aliases
        );
    }
}
