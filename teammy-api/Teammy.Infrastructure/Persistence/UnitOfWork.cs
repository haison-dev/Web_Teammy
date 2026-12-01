using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence;

public sealed class UnitOfWork(AppDbContext db) : IUnitOfWork
{
    public Task ExecuteAsync(Func<Task> action, CancellationToken ct)
        => ExecuteAsync(async () =>
        {
            await action();
            return true;
        }, ct);

    public async Task<T> ExecuteAsync<T>(Func<Task<T>> action, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        var result = await action();
        await tx.CommitAsync(ct);
        return result;
    }
}
