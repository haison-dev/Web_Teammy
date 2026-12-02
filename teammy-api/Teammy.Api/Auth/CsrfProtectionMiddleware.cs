using Teammy.Api.Common;

namespace Teammy.Api.Auth;

/// <summary>
/// Chặn CSRF cho phiên đăng nhập bằng cookie.
/// - Yêu cầu ghi dữ liệu (không phải GET/HEAD/OPTIONS) phải có header <see cref="HeaderName"/>.
///   Trình duyệt chỉ cho trang đã được CORS cho phép gửi header tùy chỉnh, còn form của trang lạ thì không.
/// - Nếu có header Origin (mọi yêu cầu ghi, và cả kết nối WebSocket của SignalR) thì phải thuộc danh sách cho phép.
/// Yêu cầu dùng header Authorization (Swagger, công cụ test) không dựa vào cookie nên không bị chặn.
/// </summary>
public sealed class CsrfProtectionMiddleware(RequestDelegate next, AuthCookieWriter cookie, string[] allowedOrigins)
{
    public const string HeaderName = "X-Requested-With";

    private static bool IsSafeMethod(string method)
        => HttpMethods.IsGet(method) || HttpMethods.IsHead(method) || HttpMethods.IsOptions(method);

    public async Task InvokeAsync(HttpContext context)
    {
        var request = context.Request;
        var usesCookie = request.Cookies.ContainsKey(cookie.CookieName)
                         && !request.Headers.ContainsKey("Authorization");

        if (usesCookie)
        {
            var origin = request.Headers.Origin.ToString();
            var isHub = request.Path.StartsWithSegments("/groupChatHub")
                        || request.Path.StartsWithSegments("/notificationHub");
            var unsafeMethod = !IsSafeMethod(request.Method);

            if (origin.Length > 0 && (unsafeMethod || isHub)
                && !allowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase))
            {
                await context.Response.WriteFailureAsync(StatusCodes.Status403Forbidden, "Nguồn gửi yêu cầu không được phép.");
                return;
            }

            // Hub tự xác thực bằng cookie qua WebSocket nên không thể gắn header tùy chỉnh; đã có kiểm tra Origin ở trên.
            if (unsafeMethod && !isHub && !request.Headers.ContainsKey(HeaderName))
            {
                await context.Response.WriteFailureAsync(StatusCodes.Status403Forbidden, "Thiếu header chống CSRF.");
                return;
            }
        }

        await next(context);
    }
}
