using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class NetworkOutageRepository(AppDbContext db) : INetworkOutageRepository
{
    public async Task RecordAsync(Guid userId, Guid outageId, DateTime disconnectedAt, DateTime reconnectedAt, CancellationToken ct)
    {
        var entry = db.NetworkOutages.Add(new NetworkOutage
        {
            UserId = userId,
            OutageId = outageId,
            DisconnectedAt = disconnectedAt,
            ReconnectedAt = reconnectedAt
        });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex) when (ex.Violates("network_outages_pkey"))
        {
            // Trình duyệt có thể gửi lại khi phản hồi trước bị mất.
            entry.State = EntityState.Detached;
            if (!await db.NetworkOutages.AnyAsync(o => o.UserId == userId && o.OutageId == outageId
                && o.DisconnectedAt == disconnectedAt && o.ReconnectedAt == reconnectedAt, ct))
                throw;
        }
    }
}
