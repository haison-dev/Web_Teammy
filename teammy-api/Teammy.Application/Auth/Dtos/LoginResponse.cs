using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Auth.Dtos;

/// <summary>Thông tin trả về trình duyệt sau khi đăng nhập. Token không nằm ở đây mà được gửi qua cookie HttpOnly.</summary>
public sealed record LoginResponse(
    Guid   UserId,
    string Email,
    string DisplayName,
    string Role,
    TokenSemesterInfo? Semester,
    bool MustChangePassword
);

/// <summary>Kết quả đăng nhập ở tầng service: token cho controller đặt vào cookie, cùng thông tin trả về client.</summary>
public sealed record LoginResult(string AccessToken, TimeSpan ExpiresIn, LoginResponse User);
