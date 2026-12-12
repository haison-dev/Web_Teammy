using System.Globalization;
using System.Security.Cryptography;
using Microsoft.Extensions.Options;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Auth.Services;

public sealed class TemporaryPasswordService(
    IPasswordService passwords,
    ISpreadsheetService spreadsheets,
    IOptions<TemporaryPasswordOptions> options) : ITemporaryPasswordService
{
    private const string Uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private const string Lowercase = "abcdefghijkmnpqrstuvwxyz";
    private const string Digits = "23456789";
    private const string Alphabet = Uppercase + Lowercase + Digits;

    public TemporaryPassword Issue()
    {
        var characters = new char[12];
        characters[0] = Pick(Uppercase);
        characters[1] = Pick(Lowercase);
        characters[2] = Pick(Digits);
        for (var i = 3; i < characters.Length; i++)
            characters[i] = Pick(Alphabet);

        RandomNumberGenerator.Shuffle(characters.AsSpan());
        var value = new string(characters);
        return new TemporaryPassword(value,
            new TemporaryCredentialWrite(passwords.Hash(value), DateTime.UtcNow.AddDays(options.Value.LifetimeDays)));
    }

    public byte[] Export(IReadOnlyList<TemporaryPasswordRow> rows)
        => spreadsheets.CreateSheet("Mật khẩu tạm", ["Email", "Họ tên", "Mã SV", "Mật khẩu tạm", "Hết hạn (UTC)"],
            rows.Select(row => (IReadOnlyList<string>)[row.Email, row.DisplayName, row.StudentCode ?? "", row.Password.Value,
                row.Password.Credential.ExpiresAt.ToString("yyyy-MM-dd HH:mm 'UTC'", CultureInfo.InvariantCulture)]).ToArray());

    private static char Pick(string alphabet) => alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
}
