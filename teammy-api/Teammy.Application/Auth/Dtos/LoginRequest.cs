namespace Teammy.Application.Auth.Dtos;

public sealed record LoginRequest(string Email, string Password);

public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public sealed record SetPasswordRequest(string NewPassword);
