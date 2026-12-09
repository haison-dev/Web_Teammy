using Teammy.Application.Connectivity.Dtos;

namespace Teammy.Application.Connectivity.Services;

public interface INetworkOutageService
{
    Task RecordAsync(Guid userId, Guid outageId, NetworkOutageRequest request, CancellationToken ct);
}
