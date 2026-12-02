using Microsoft.EntityFrameworkCore.Storage;

namespace Teammy.Infrastructure.Persistence;

/// <summary>
/// Transaction chỉ được commit hoặc hủy bởi nơi đã mở nó. Khi đang có transaction bên ngoài
/// (do <see cref="UnitOfWork"/> mở) thì commit và dispose không làm gì, để transaction ngoài quyết định.
/// </summary>
public sealed class OwnedTransaction(IDbContextTransaction? transaction) : IAsyncDisposable
{
    public Task CommitAsync(CancellationToken ct)
        => transaction?.CommitAsync(ct) ?? Task.CompletedTask;

    public ValueTask DisposeAsync()
        => transaction?.DisposeAsync() ?? ValueTask.CompletedTask;
}
