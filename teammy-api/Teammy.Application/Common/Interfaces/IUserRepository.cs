namespace Teammy.Application.Common.Interfaces;

public interface IUserRepository
{
    Task<LoginAccount?> FindActiveByEmailAsync(string email, CancellationToken ct);
    Task<AccountCredentials?> GetCredentialsAsync(Guid userId, CancellationToken ct);
    Task<AccountSession?> GetSessionAsync(Guid userId, CancellationToken ct);
    Task<bool> SetPasswordAsync(Guid userId, string passwordHash, Guid expectedStamp, DateTime? temporaryExpiry, CancellationToken ct);
    Task<bool> RevokeSessionsAsync(Guid userId, CancellationToken ct);
}

public sealed record LoginAccount(Guid UserId, string Email, string DisplayName, string Role, AccountCredentials Credentials);

public sealed record AccountCredentials(string? PasswordHash, AccountSession Session);

public sealed record AccountSession(Guid SecurityStamp, bool IsActive, bool MustChangePassword, DateTime? TempPasswordExpiresAt)
{
    public bool IsTemporaryPasswordExpired(DateTime utcNow)
        => MustChangePassword && TempPasswordExpiresAt <= utcNow;
}
