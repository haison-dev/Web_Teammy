using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class UserRepository(AppDbContext db) : IUserRepository
{
    public Task<LoginAccount?> FindActiveByEmailAsync(string email, CancellationToken ct)
        => (from u in db.Users.AsNoTracking()
            join ur in db.UserRoles on u.UserId equals ur.UserId
            join r in db.Roles on ur.RoleId equals r.RoleId
            where u.Email == email && u.IsActive
            select new LoginAccount(u.UserId, u.Email, u.DisplayName, r.Name,
                new AccountCredentials(u.PasswordHash,
                    new AccountSession(u.SecurityStamp, u.IsActive, u.MustChangePassword, u.TempPasswordExpiresAt))))
            .FirstOrDefaultAsync(ct);

    public Task<AccountCredentials?> GetCredentialsAsync(Guid userId, CancellationToken ct)
        => db.Users.AsNoTracking().Where(u => u.UserId == userId)
            .Select(u => new AccountCredentials(u.PasswordHash,
                new AccountSession(u.SecurityStamp, u.IsActive, u.MustChangePassword, u.TempPasswordExpiresAt)))
            .SingleOrDefaultAsync(ct);

    public Task<AccountSession?> GetSessionAsync(Guid userId, CancellationToken ct)
        => db.Users.AsNoTracking().Where(u => u.UserId == userId)
            .Select(u => new AccountSession(u.SecurityStamp, u.IsActive, u.MustChangePassword, u.TempPasswordExpiresAt))
            .SingleOrDefaultAsync(ct);

    public async Task<bool> SetPasswordAsync(Guid userId, string passwordHash, Guid expectedStamp, DateTime? temporaryExpiry, CancellationToken ct)
    {
        var stamp = Guid.NewGuid();
        var now = DateTime.UtcNow;
        return await db.Users.Where(u => u.UserId == userId && u.SecurityStamp == expectedStamp)
            .ExecuteUpdateAsync(update => update
                .SetProperty(u => u.PasswordHash, passwordHash)
                .SetProperty(u => u.SecurityStamp, stamp)
                .SetProperty(u => u.MustChangePassword, temporaryExpiry.HasValue)
                .SetProperty(u => u.TempPasswordExpiresAt, temporaryExpiry)
                .SetProperty(u => u.PasswordChangedAt, u => temporaryExpiry.HasValue ? u.PasswordChangedAt : now)
                .SetProperty(u => u.UpdatedAt, now), ct) > 0;
    }

    public async Task<bool> RevokeSessionsAsync(Guid userId, CancellationToken ct)
    {
        var stamp = Guid.NewGuid();
        return await db.Users.Where(u => u.UserId == userId)
            .ExecuteUpdateAsync(update => update.SetProperty(u => u.SecurityStamp, stamp), ct) > 0;
    }
}
