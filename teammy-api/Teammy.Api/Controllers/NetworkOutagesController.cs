using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Connectivity.Dtos;
using Teammy.Application.Connectivity.Services;

namespace Teammy.Api.Controllers;

[Authorize]
[Route("api/network-outages")]
public sealed class NetworkOutagesController(INetworkOutageService service) : BaseApiController
{
    [HttpPut("{outageId:guid}")]
    public async Task<ActionResult<ResponseData<object>>> Record(Guid outageId, NetworkOutageRequest request, CancellationToken ct)
    {
        await service.RecordAsync(CurrentUserId, outageId, request, ct);
        return Success();
    }
}
