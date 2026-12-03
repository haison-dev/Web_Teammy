using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Auth.Services;

public interface ITemporaryPasswordService
{
    TemporaryPassword Issue();
    byte[] Export(IReadOnlyList<TemporaryPasswordRow> rows);
}

public sealed record TemporaryPassword(string Value, TemporaryCredentialWrite Credential);

public sealed record TemporaryPasswordRow(string Email, string DisplayName, string? StudentCode, TemporaryPassword Password);

public sealed class TemporaryPasswordOptions
{
    public int LifetimeDays { get; set; } = 14;
}
