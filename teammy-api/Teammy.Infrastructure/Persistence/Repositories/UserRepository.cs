using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Domain.Users;
using Teammy.Infrastructure.Mapping;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class UserRepository(AppDbContext db) : IUserRepository
{
    public async Task<User?> FindActiveByEmailAsync(string email, CancellationToken ct)
    {
        var query =
            from u in db.Users
            join ur in db.UserRoles on u.UserId equals ur.UserId
            join r in db.Roles on ur.RoleId equals r.RoleId
            where u.Email == email && u.IsActive
            select new { u, RoleName = r.Name };

        var row = await query.AsNoTracking().FirstOrDefaultAsync(ct);
        return row is null ? null : PersistenceToDomainMapper.ToDomainUser(row.u, row.RoleName!);
    }

    public async Task UpdateAsync(User user, CancellationToken ct)
    {
        var ef = await db.Users.FirstAsync(x => x.UserId == user.Id, ct);
        ef.DisplayName = user.DisplayName;
        ef.EmailVerified = user.EmailVerified;
        ef.AvatarUrl = user.AvatarUrl;
        ef.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public Task<string?> GetPasswordHashAsync(Guid userId, CancellationToken ct)
        => db.Users.AsNoTracking()
            .Where(u => u.UserId == userId)
            .Select(u => u.PasswordHash)
            .FirstOrDefaultAsync(ct);

    public async Task SetPasswordHashAsync(Guid userId, string passwordHash, CancellationToken ct)
    {
        var entity = await db.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        entity.PasswordHash = passwordHash;
        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }
}
