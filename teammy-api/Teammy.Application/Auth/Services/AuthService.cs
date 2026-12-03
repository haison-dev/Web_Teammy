using Teammy.Application.Auth.Dtos;
using Teammy.Application.Authorization.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Moderation;

namespace Teammy.Application.Auth.Services;

public sealed class AuthService(
    IPasswordService passwords,
    IUserRepository userRepository,
    ITokenService tokenService,
    IStudentSemesterReadOnlyQueries studentSemesters,
    ISemesterReadOnlyQueries semesterQueries,
    IUserReadOnlyQueries userQueries,
    IAccountSessionNotifier sessions,
    IAccountAuditService audit,
    IPermissionService permissions,
    IForumModerationRepository moderation) : IAuthService
{
    private const string InvalidCredentials = "Email hoặc mật khẩu không đúng.";
    private const string ExpiredPassword = "Mật khẩu tạm đã hết hạn. Vui lòng liên hệ người cấp tài khoản để được cấp lại.";

    public async Task<CurrentUserDto> GetCurrentUserAsync(Guid userId, CancellationToken ct)
    {
        var user = await userQueries.GetCurrentUserAsync(userId, ct) ?? throw new NotFoundException("Không tìm thấy người dùng.");
        return user with { Permissions = (await permissions.GetForRoleAsync(user.Role, ct)).Order().ToList() };
    }

    public async Task<LoginResult> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrEmpty(request.Password))
            throw new BadRequestException("Vui lòng nhập email và mật khẩu.");

        var user = await userRepository.FindActiveByEmailAsync(request.Email.Trim(), ct);
        if (user?.Credentials.PasswordHash is not { } hash || !passwords.Verify(hash, request.Password))
            throw new UnauthenticatedException(InvalidCredentials);
        if (await moderation.FindActiveLockAsync(user.UserId, ct) is { } sanction)
        {
            var duration = sanction.EndsAt is DateTime endsAt ? $"đến {endsAt:yyyy-MM-dd HH:mm} UTC" : "vô thời hạn";
            throw new UnauthenticatedException($"Tài khoản bị khóa {duration}. Lý do: {sanction.Reason}");
        }
        if (user.Credentials.Session.IsTemporaryPasswordExpired(DateTime.UtcNow))
            throw new UnauthenticatedException(ExpiredPassword);

        TokenSemesterInfo? semesterInfo = null;
        if (string.Equals(user.Role, "student", StringComparison.OrdinalIgnoreCase)
            && await studentSemesters.GetCurrentSemesterIdAsync(user.UserId, ct) is Guid semesterId
            && await semesterQueries.GetByIdAsync(semesterId, ct) is { } semester)
        {
            semesterInfo = new TokenSemesterInfo(semester.SemesterId, semester.Season, semester.Year,
                semester.StartDate, semester.EndDate);
        }

        var jwt = tokenService.CreateAccessToken(user.UserId, user.Email, user.DisplayName, user.Role,
            user.Credentials.Session.SecurityStamp, semesterInfo);

        await audit.RecordAsync(user.UserId, "ACCOUNT_LOGIN", "Đăng nhập thành công.", ct, user.UserId);
        return new LoginResult(jwt, tokenService.AccessTokenLifetime,
            new LoginResponse(user.UserId, user.Email, user.DisplayName, user.Role, semesterInfo,
                user.Credentials.Session.MustChangePassword));
    }

    public async Task<LoginResult> ChangePasswordAsync(Guid userId, Guid expectedStamp, ChangePasswordRequest request, CancellationToken ct)
    {
        PasswordPolicy.EnsureValid(request.NewPassword);
        var user = await GetCurrentUserAsync(userId, ct);
        var credentials = await userRepository.GetCredentialsAsync(userId, ct);
        if (credentials is null || !credentials.Session.IsActive || credentials.Session.SecurityStamp != expectedStamp)
            throw new UnauthenticatedException("Phiên đã hết hiệu lực. Vui lòng đăng nhập lại.");
        if (credentials.Session.IsTemporaryPasswordExpired(DateTime.UtcNow))
            throw new UnauthenticatedException(ExpiredPassword);
        if (credentials.PasswordHash is not { } hash || !passwords.Verify(hash, request.CurrentPassword ?? string.Empty))
            throw new BadRequestException("Mật khẩu hiện tại không đúng.");
        if (passwords.Verify(hash, request.NewPassword))
            throw new BadRequestException("Mật khẩu mới phải khác mật khẩu hiện tại.");

        await SavePasswordAsync(userId, expectedStamp, request.NewPassword, ct);
        return await LoginAsync(new LoginRequest(user.Email, request.NewPassword), ct);
    }

    public async Task SetPasswordAsync(Guid userId, string newPassword, Guid actorId, CancellationToken ct)
    {
        PasswordPolicy.EnsureValid(newPassword);
        await permissions.EnsureCanActOnAccountAsync(actorId, userId, ct);
        var account = await userRepository.GetSessionAsync(userId, ct)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        await SavePasswordAsync(userId, account.SecurityStamp, newPassword, ct);
        await audit.RecordAsync(actorId, "ACCOUNT_PASSWORD_RESET", "Đã đặt lại mật khẩu cho tài khoản.", ct, userId);
    }

    public async Task RevokeSessionsAsync(Guid userId, Guid actorId, CancellationToken ct)
    {
        if (actorId != userId)
            await permissions.EnsureCanActOnAccountAsync(actorId, userId, ct);
        if (!await userRepository.RevokeSessionsAsync(userId, ct))
            throw new NotFoundException("Không tìm thấy người dùng.");
        sessions.Disconnect(userId);
        await audit.RecordAsync(actorId, "ACCOUNT_SESSIONS_REVOKED", "Đã đăng xuất tài khoản khỏi mọi thiết bị.", ct, userId);
    }

    private async Task SavePasswordAsync(Guid userId, Guid expectedStamp, string password, CancellationToken ct)
    {
        if (!await userRepository.SetPasswordAsync(userId, passwords.Hash(password), expectedStamp, null, ct))
            throw new ConflictException("Tài khoản vừa thay đổi. Vui lòng thử lại.");
        sessions.Disconnect(userId);
    }
}
