namespace Teammy.Application.Common.Interfaces;

/// <summary>
/// Gom các thao tác ghi của nhiều repository vào một transaction.
/// Gọi lồng nhau thì dùng chung transaction ngoài cùng.
/// </summary>
public interface IUnitOfWork
{
    Task ExecuteAsync(Func<Task> action, CancellationToken ct);
    Task<T> ExecuteAsync<T>(Func<Task<T>> action, CancellationToken ct);
}
