using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Semesters.Services;

public interface ISemesterStudentService
{
    byte[] Template();
    Task<IReadOnlyList<SemesterStudentDto>> ListAsync(Guid semesterId, CancellationToken ct);
    Task<IReadOnlyList<EnrollmentCandidateDto>> SearchCandidatesAsync(Guid semesterId, string? query, CancellationToken ct);
    Task<int> EnrollAsync(Guid semesterId, EnrollStudentsRequest request, Guid actorId, CancellationToken ct);
    Task<byte[]> ImportAsync(Guid semesterId, Stream content, Guid actorId, CancellationToken ct);
    Task<byte[]> ReissueAsync(Guid semesterId, Guid userId, Guid actorId, CancellationToken ct);
}
