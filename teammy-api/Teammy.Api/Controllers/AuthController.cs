using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Auth.Dtos;
using Teammy.Application.Auth.Services;

namespace Teammy.Api.Controllers;

[Route("api/auth")]
public sealed class AuthController(IAuthService service, AuthCookieWriter cookie) : BaseApiController
{
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<LoginResponse>>> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var result = await service.LoginAsync(request, ct);
        cookie.Write(Response, result.AccessToken, result.ExpiresIn);
        return Success(result.User);
    }

    // Xóa cookie đăng nhập. Cho phép gọi khi chưa đăng nhập để luôn dọn được cookie hết hạn.
    [HttpPost("logout")]
    [AllowAnonymous]
    public ActionResult<ResponseData<object>> Logout()
    {
        cookie.Clear(Response);
        return Success();
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<ResponseData<CurrentUserDto>>> Me(CancellationToken ct)
        => Success(await service.GetCurrentUserAsync(CurrentUserId, ct));

    [HttpPut("me/password")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
    {
        await service.ChangePasswordAsync(CurrentUserId, request, ct);
        return Success();
    }

    // Tài khoản mới (tạo tay hoặc import) chỉ đăng nhập được sau khi admin đặt mật khẩu.
    [HttpPut("users/{userId:guid}/password")]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<ResponseData<object>>> SetPassword(Guid userId, [FromBody] SetPasswordRequest request, CancellationToken ct)
    {
        await service.SetPasswordAsync(userId, request.NewPassword, ct);
        return Success();
    }
}
