using Microsoft.Extensions.Options;

namespace Teammy.Api.Auth;

/// <summary>Ghi và xóa cookie chứa access token.</summary>
public sealed class AuthCookieWriter(IOptions<AuthCookieOptions> options)
{
    private readonly AuthCookieOptions _options = options.Value;

    public string CookieName => _options.Name;

    public void Write(HttpResponse response, string accessToken, TimeSpan lifetime)
        => response.Cookies.Append(_options.Name, accessToken, Build(lifetime));

    public void Clear(HttpResponse response)
        => response.Cookies.Delete(_options.Name, Build(null));

    // Xóa cookie phải dùng đúng Path, SameSite và Secure như lúc ghi thì trình duyệt mới chấp nhận.
    private CookieOptions Build(TimeSpan? lifetime) => new()
    {
        HttpOnly = true,
        Secure = _options.Secure,
        SameSite = _options.SameSite,
        Path = "/",
        MaxAge = lifetime,
        IsEssential = true
    };
}
