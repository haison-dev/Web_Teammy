namespace Teammy.Application.Connectivity.Dtos;

public sealed record NetworkOutageRequest(Guid UserId, DateTime DisconnectedAt, DateTime ReconnectedAt);
