namespace Teammy.Api.Auth;

/// <summary>
/// Cấu hình cookie chứa access token (mục "Auth:Cookie").
/// Cookie luôn HttpOnly để script trên trang không đọc được token.
/// </summary>
public sealed class AuthCookieOptions
{
    public const string SectionName = "Auth:Cookie";

    public string Name { get; set; } = "teammy_access";

    /// <summary>
    /// None khi frontend và API khác site (bản deploy), cần đi kèm Secure.
    /// Lax khi chạy local, vì localhost:5173 và localhost:5126 cùng site.
    /// </summary>
    public SameSiteMode SameSite { get; set; } = SameSiteMode.None;

    /// <summary>Chỉ gửi cookie qua HTTPS. Chỉ tắt khi chạy local bằng HTTP.</summary>
    public bool Secure { get; set; } = true;
}
