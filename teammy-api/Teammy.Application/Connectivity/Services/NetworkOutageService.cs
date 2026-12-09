using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Connectivity.Dtos;

namespace Teammy.Application.Connectivity.Services;

public sealed class NetworkOutageService(INetworkOutageRepository repository) : INetworkOutageService
{
    public Task RecordAsync(Guid userId, Guid outageId, NetworkOutageRequest request, CancellationToken ct)
    {
        if (userId != request.UserId)
            throw new ForbiddenException("Sự kiện kết nối thuộc tài khoản khác.");

        var start = UtcTime.ToUtc(request.DisconnectedAt);
        var end = UtcTime.ToUtc(request.ReconnectedAt);
        if (outageId == Guid.Empty || start == default || end < start)
            throw new BadRequestException("Mã sự kiện hoặc khoảng thời gian mất mạng không hợp lệ.");

        return repository.RecordAsync(userId, outageId, start, end, ct);
    }
}
