using Teammy.Application.Auth.Dtos;

namespace Teammy.Application.Auth.Services;

public interface IAuthService
{
    Task<CurrentUserDto> GetCurrentUserAsync(Guid userId, CancellationToken ct);
    Task<LoginResult> LoginAsync(LoginRequest request, CancellationToken ct);
    Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct);
    Task SetPasswordAsync(Guid userId, string newPassword, CancellationToken ct);
}
