using Teammy.Domain.Users;

namespace Teammy.Application.Common.Interfaces;

public interface IUserRepository
{
    Task<User?> FindActiveByEmailAsync(string email, CancellationToken ct);
    Task UpdateAsync(User user, CancellationToken ct);
    Task<string?> GetPasswordHashAsync(Guid userId, CancellationToken ct);
    Task SetPasswordHashAsync(Guid userId, string passwordHash, CancellationToken ct);
}
