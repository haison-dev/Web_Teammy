using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IStudentSemesterReadOnlyQueries
{
    Task<IReadOnlyList<EnrollmentCandidateDto>> SearchCandidatesAsync(Guid semesterId, string keyword, CancellationToken ct);
    Task<Guid?> GetCurrentSemesterIdAsync(Guid userId, CancellationToken ct);
    Task<IReadOnlyList<SemesterStudentDto>> ListStudentsAsync(Guid semesterId, CancellationToken ct);
}
