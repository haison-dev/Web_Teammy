using Teammy.Application.Common.Exceptions;
namespace Teammy.Application.Auth.Services;

public static class PasswordPolicy
{
    public const int MinLength = 8;

    public static void EnsureValid(string? password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length < MinLength)
            throw new BadRequestException($"Mật khẩu phải có ít nhất {MinLength} ký tự.");
    }
}
