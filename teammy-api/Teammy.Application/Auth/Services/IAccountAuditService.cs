namespace Teammy.Application.Auth.Services;

public interface IAccountAuditService
{
    Task RecordAsync(Guid actorId, string action, string message, CancellationToken ct, Guid? targetUserId = null);
}
