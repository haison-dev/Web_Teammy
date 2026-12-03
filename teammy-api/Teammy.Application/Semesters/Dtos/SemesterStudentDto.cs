namespace Teammy.Application.Semesters.Dtos;

public sealed record SemesterStudentDto(Guid UserId, string Email, string DisplayName, string? StudentCode,
    bool IsCurrent, bool IsActive, string PasswordStatus, DateTime? TemporaryPasswordExpiresAt);

public sealed record EnrollmentCandidateDto(Guid UserId, string Email, string DisplayName, string? StudentCode,
    Guid? CurrentSemesterId, string? CurrentSemesterSeason, int? CurrentSemesterYear);

public sealed record EnrollStudentsRequest(IReadOnlyList<Guid>? UserIds, string? Reason);
