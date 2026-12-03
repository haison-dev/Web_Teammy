using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IStudentSemesterReadOnlyQueries
{
    Task<Guid?> GetCurrentSemesterIdAsync(Guid userId, CancellationToken ct);
    Task<IReadOnlyList<SemesterStudentDto>> ListStudentsAsync(Guid semesterId, CancellationToken ct);
}
