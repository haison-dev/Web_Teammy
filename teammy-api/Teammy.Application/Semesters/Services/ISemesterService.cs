using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Semesters.Services;

public interface ISemesterService
{
    Task<Guid> CreateAsync(SemesterUpsertRequest req, CancellationToken ct);
    Task UpdateAsync(Guid id, SemesterUpsertRequest req, CancellationToken ct);
    Task<IReadOnlyList<SemesterSummaryDto>> GetSemestersAsync(CancellationToken ct);
    Task<SemesterDetailDto> GetSemesterAsync(Guid id, CancellationToken ct);
    Task<SemesterDetailDto> GetActiveSemesterAsync(CancellationToken ct);
    Task<SemesterPolicyDto> GetPolicyAsync(Guid id, CancellationToken ct);
    Task UpsertPolicyAsync(Guid id, SemesterPolicyUpsertRequest req, CancellationToken ct);
    Task SetMentorLimitAsync(Guid id, int maxGroupsPerMentor, CancellationToken ct);
    Task ActivateAsync(Guid id, CancellationToken ct);
}
