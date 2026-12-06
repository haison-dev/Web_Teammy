namespace Teammy.Application.Groups.Services;

public interface IGroupLifecycleService
{
    Task ConfirmActiveAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task ActivateByModeratorAsync(Guid groupId, Guid moderatorId, string? reason, CancellationToken ct);
    Task CloseByModeratorAsync(Guid groupId, Guid moderatorId, string? reason, CancellationToken ct);
    Task RequestCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task ConfirmCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task RejectCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
}
