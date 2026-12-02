using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class SkillDictionaryWriteRepository : ISkillDictionaryWriteRepository
{
    private readonly AppDbContext _db;

    public SkillDictionaryWriteRepository(AppDbContext db) => _db = db;

    public Task<bool> TokenExistsAsync(string token, CancellationToken ct)
    {
        var normalizedToken = token.Trim();
        return _db.SkillDictionaries.AnyAsync(x => x.Token == normalizedToken, ct);
    }

    public async Task CreateAsync(string token, string role, string major, IReadOnlyList<string> aliases, CancellationToken ct)
    {
        var entity = new SkillDictionary
        {
            Token = token,
            Role = role,
            Major = major,
            SkillAliases = aliases
                .Select(alias => new SkillAlias
                {
                    Alias = alias,
                    Token = token
                })
                .ToList()
        };

        _db.SkillDictionaries.Add(entity);
        await SaveAsync(ct);
    }

    public async Task UpdateAsync(string token, string role, string major, IReadOnlyList<string> aliases, CancellationToken ct)
    {
        var entity = await _db.SkillDictionaries
            .Include(x => x.SkillAliases)
            .FirstOrDefaultAsync(x => x.Token == token, ct)
            ?? throw new NotFoundException("Không tìm thấy kỹ năng.");

        entity.Role = role;
        entity.Major = major;

        var desired = new HashSet<string>(aliases, System.StringComparer.OrdinalIgnoreCase);

        var existing = entity.SkillAliases.ToList();
        foreach (var alias in existing)
        {
            if (!desired.Contains(alias.Alias))
                _db.SkillAliases.Remove(alias);
        }

        var existingSet = existing
            .Select(x => x.Alias)
            .ToHashSet(System.StringComparer.OrdinalIgnoreCase);

        foreach (var alias in desired)
        {
            if (!existingSet.Contains(alias))
            {
                entity.SkillAliases.Add(new SkillAlias
                {
                    Alias = alias,
                    Token = token
                });
            }
        }

        await SaveAsync(ct);
    }

    public async Task DeleteAsync(string token, CancellationToken ct)
    {
        var entity = await _db.SkillDictionaries
            .Include(x => x.SkillAliases)
            .FirstOrDefaultAsync(x => x.Token == token, ct);

        if (entity is null)
            return;

        _db.SkillAliases.RemoveRange(entity.SkillAliases);
        _db.SkillDictionaries.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    // Báo rõ giá trị nào đã bị dùng thay vì thông báo trùng chung chung.
    private async Task SaveAsync(CancellationToken ct)
    {
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex)
        {
            // Bỏ các dòng bị từ chối để dòng import kế tiếp vẫn lưu được.
            _db.ChangeTracker.Clear();

            if (ex.Violates("skill_aliases_pkey"))
                throw new ConflictException("Tên gọi khác này đã thuộc về một kỹ năng khác.", ex);
            if (ex.Violates("skill_dictionary_pkey"))
                throw new ConflictException("Mã kỹ năng đã tồn tại.", ex);
            throw;
        }
    }
}
