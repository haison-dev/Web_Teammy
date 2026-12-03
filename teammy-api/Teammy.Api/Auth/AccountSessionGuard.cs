using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Teammy.Api.Common;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Auth;

public static class AccountSessionGuard
{
    public const string StampClaim = "security_stamp";
    private const string RequiresPasswordClaim = "must_change_password";
    public const string PasswordChangeRequired = "PASSWORD_CHANGE_REQUIRED";

    public static Guid GetSecurityStamp(ClaimsPrincipal principal)
        => Guid.TryParse(principal.FindFirstValue(StampClaim), out var value)
            ? value
            : throw new UnauthenticatedException("Phiên đã hết hiệu lực. Vui lòng đăng nhập lại.");

    public static bool TryGetIdentity(ClaimsPrincipal? principal, out Guid userId, out Guid stamp)
    {
        stamp = Guid.Empty;
        return Guid.TryParse(principal?.FindFirstValue(ClaimTypes.NameIdentifier), out userId)
            && Guid.TryParse(principal?.FindFirstValue(StampClaim), out stamp);
    }

    public static async Task ValidateAsync(TokenValidatedContext context)
    {
        var users = context.HttpContext.RequestServices.GetRequiredService<IUserRepository>();
        if (!TryGetIdentity(context.Principal, out var userId, out var stamp)
            || await users.GetSessionAsync(userId, context.HttpContext.RequestAborted) is not { } session
            || !session.IsActive || session.SecurityStamp != stamp
            || session.IsTemporaryPasswordExpired(DateTime.UtcNow))
        {
            context.Fail("Phiên đã hết hiệu lực. Vui lòng đăng nhập lại.");
            return;
        }

        if (session.MustChangePassword && context.Principal?.Identity is ClaimsIdentity identity)
            identity.AddClaim(new Claim(RequiresPasswordClaim, "true"));
    }

    public static async Task RestrictTemporarySessionAsync(HttpContext context, RequestDelegate next)
    {
        var path = context.Request.Path;
        var method = context.Request.Method;
        if (context.User.HasClaim(RequiresPasswordClaim, "true")
            && (path.StartsWithSegments("/api") || path.StartsWithSegments("/groupChatHub") || path.StartsWithSegments("/notificationHub"))
            && !IsAllowed(path, method))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(ResponseData.Failure(StatusCodes.Status403Forbidden,
                "Vui lòng đổi mật khẩu tạm trước khi sử dụng Teammy.", PasswordChangeRequired), context.RequestAborted);
            return;
        }

        await next(context);
    }

    private static bool IsAllowed(PathString path, string method)
        => (path == "/api/auth/me" && HttpMethods.IsGet(method))
            || (path == "/api/auth/me/password" && HttpMethods.IsPut(method))
            || (path == "/api/auth/logout" && HttpMethods.IsPost(method));
}
