namespace Teammy.Application.Semesters.Dtos;

public sealed record SemesterStudentDto(Guid UserId, string Email, string DisplayName, string? StudentCode,
    bool IsCurrent, bool IsActive, string PasswordStatus, DateTime? TemporaryPasswordExpiresAt);
