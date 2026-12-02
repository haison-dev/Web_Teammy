namespace Teammy.Application.Common.Interfaces;

public interface IMentorLookupService
{
    Task<Guid> GetMentorIdByEmailAsync(string email, CancellationToken ct);
}
