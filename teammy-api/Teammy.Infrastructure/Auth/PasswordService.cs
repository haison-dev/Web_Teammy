using Microsoft.AspNetCore.Identity;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Auth;

/// <summary>Băm PBKDF2 với salt riêng cho mỗi mật khẩu, dùng thư viện của ASP.NET Core Identity.</summary>
public sealed class PasswordService : IPasswordService
{
    private static readonly PasswordHasher<object> Hasher = new();
    private static readonly object Subject = new();

    public string Hash(string password) => Hasher.HashPassword(Subject, password);

    public bool Verify(string passwordHash, string password)
        => Hasher.VerifyHashedPassword(Subject, passwordHash, password) != PasswordVerificationResult.Failed;
}
