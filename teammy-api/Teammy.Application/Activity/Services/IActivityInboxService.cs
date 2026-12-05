using Teammy.Application.Activity.Dtos;

namespace Teammy.Application.Activity.Services;

public interface IActivityInboxService
{
    Task<ActivityInboxPage> ListAsync(Guid userId, CancellationToken ct);
    Task MarkReadAsync(Guid userId, MarkActivityReadRequest request, CancellationToken ct);
}
