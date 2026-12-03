namespace Teammy.Application.Common.Interfaces;

public interface ITokenService
{
    /// <summary>Thời gian sống của access token. Cookie chứa token dùng cùng giá trị này.</summary>
    TimeSpan AccessTokenLifetime { get; }

    string CreateAccessToken(Guid userId, string email, string displayName, string role, Guid securityStamp, TokenSemesterInfo? semester);
}

public sealed record TokenSemesterInfo(
    Guid SemesterId,
    string Season,
    int Year,
    DateOnly StartDate,
    DateOnly EndDate
);
