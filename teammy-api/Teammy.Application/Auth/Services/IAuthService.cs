using Teammy.Application.Auth.Dtos;

namespace Teammy.Application.Auth.Services;

public interface IAuthService
{
    Task<CurrentUserDto> GetCurrentUserAsync(Guid userId, CancellationToken ct);
    Task<LoginResult> LoginAsync(LoginRequest request, CancellationToken ct);
    Task<LoginResult> ChangePasswordAsync(Guid userId, Guid expectedStamp, ChangePasswordRequest request, CancellationToken ct);
    Task RevokeSessionsAsync(Guid userId, Guid actorId, CancellationToken ct);
    Task SetPasswordAsync(Guid userId, string newPassword, Guid actorId, CancellationToken ct);
}
