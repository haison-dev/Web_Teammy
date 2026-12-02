using Teammy.Application.Common.Exceptions;
using Teammy.Application.Auth.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Auth.Services;
public sealed class AuthService(
    IPasswordService passwords,
    IUserRepository userRepository,
    ITokenService tokenService,
    IStudentSemesterReadOnlyQueries studentSemesters,
    ISemesterReadOnlyQueries semesterQueries,
    IUserReadOnlyQueries userQueries) : IAuthService
{
    public async Task<CurrentUserDto> GetCurrentUserAsync(Guid userId, CancellationToken ct)
        => await userQueries.GetCurrentUserAsync(userId, ct) ?? throw new NotFoundException("Không tìm thấy người dùng.");

    private const string InvalidCredentials = "Email hoặc mật khẩu không đúng.";

    public async Task<LoginResult> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrEmpty(request.Password))
            throw new BadRequestException("Vui lòng nhập email và mật khẩu.");

        var user = await userRepository.FindActiveByEmailAsync(request.Email.Trim(), ct);
        var hash = user is null ? null : await userRepository.GetPasswordHashAsync(user.Id, ct);
        if (user is null || hash is null || !passwords.Verify(hash, request.Password))
            throw new UnauthenticatedException(InvalidCredentials);

        TokenSemesterInfo? semesterInfo = null;
        if (string.Equals(user.RoleName, "student", StringComparison.OrdinalIgnoreCase))
        {
            var semesterId = await studentSemesters.GetCurrentSemesterIdAsync(user.Id, ct);
            if (semesterId.HasValue)
            {
                var semester = await semesterQueries.GetByIdAsync(semesterId.Value, ct);
                if (semester is not null)
                {
                    semesterInfo = new TokenSemesterInfo(
                        semester.SemesterId,
                        semester.Season,
                        semester.Year,
                        semester.StartDate,
                        semester.EndDate);
                }
            }
        }

        var jwt = tokenService.CreateAccessToken(
            user.Id, user.Email, user.DisplayName, user.RoleName, semesterInfo);

        return new LoginResult(
            jwt,
            tokenService.AccessTokenLifetime,
            new LoginResponse(user.Id, user.Email, user.DisplayName, user.RoleName, semesterInfo));
    }

    public async Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct)
    {
        PasswordPolicy.EnsureValid(request.NewPassword);

        var hash = await userRepository.GetPasswordHashAsync(userId, ct);
        if (hash is null || !passwords.Verify(hash, request.CurrentPassword ?? string.Empty))
            throw new BadRequestException("Mật khẩu hiện tại không đúng.");

        await userRepository.SetPasswordHashAsync(userId, passwords.Hash(request.NewPassword), ct);
    }

    public Task SetPasswordAsync(Guid userId, string newPassword, CancellationToken ct)
    {
        PasswordPolicy.EnsureValid(newPassword);
        return userRepository.SetPasswordHashAsync(userId, passwords.Hash(newPassword), ct);
    }
}
