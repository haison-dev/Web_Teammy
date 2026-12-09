namespace Teammy.Infrastructure.Persistence.Models;

public sealed class NetworkOutage
{
    public Guid UserId { get; set; }
    public Guid OutageId { get; set; }
    public DateTime DisconnectedAt { get; set; }
    public DateTime ReconnectedAt { get; set; }
}
