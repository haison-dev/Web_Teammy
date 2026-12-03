namespace Teammy.Application.Groups.Services;

public interface IWorkspaceWriteService
{
    Task ExecuteAsync(Guid groupId, Func<Task> write, CancellationToken ct);
    Task<T> ExecuteAsync<T>(Guid groupId, Func<Task<T>> write, CancellationToken ct);
    Task InitializeBoardAsync(Guid groupId, CancellationToken ct);
}
