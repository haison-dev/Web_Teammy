using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace Teammy.Api.Common;

/// <summary>Đọc thông tin người dùng từ token. Dùng chung cho controller và SignalR hub.</summary>
public static class ClaimsPrincipalExtensions
{
    public static Guid? GetUserIdOrNull(this ClaimsPrincipal? user)
    {
        var value = user?.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? user?.FindFirstValue(JwtRegisteredClaimNames.Sub);
        return Guid.TryParse(value, out var id) ? id : null;
    }

    public static string? GetDisplayName(this ClaimsPrincipal? user)
        => user?.FindFirstValue(ClaimTypes.Name) ?? user?.Identity?.Name;
}
