namespace Teammy.Application.Common.Interfaces;

public interface INetworkOutageRepository
{
    Task RecordAsync(Guid userId, Guid outageId, DateTime disconnectedAt, DateTime reconnectedAt, CancellationToken ct);
}
