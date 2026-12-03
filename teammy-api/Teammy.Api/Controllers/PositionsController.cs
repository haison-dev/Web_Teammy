using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Common.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Positions.Dtos;
using Teammy.Application.Positions.Services;

namespace Teammy.Api.Controllers;

[Route("api/positions")]
public sealed class PositionsController(IPositionService service) : BaseApiController
{
    public sealed record CreatePositionRequest(Guid MajorId, string PositionName);
    public sealed record UpdatePositionRequest(Guid MajorId, string PositionName);

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<PositionDto>>>> List([FromQuery] Guid majorId, CancellationToken ct)
        => Success(await service.ListByMajorAsync(majorId, ct));

    [HttpPost]
    [HasPermission(Permissions.Catalog.Manage)]
    public async Task<ActionResult<ResponseData<CreatedPositionDto>>> Create([FromBody] CreatePositionRequest req, CancellationToken ct)
        => Success(new CreatedPositionDto(await service.CreateAsync(req.MajorId, req.PositionName, ct)));

    [HttpPut("{id:guid}")]
    [HasPermission(Permissions.Catalog.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Update([FromRoute] Guid id, [FromBody] UpdatePositionRequest req, CancellationToken ct)
    {
        await service.UpdateAsync(id, req.MajorId, req.PositionName, ct);
        return Success();
    }

    [HttpDelete("{id:guid}")]
    [HasPermission(Permissions.Catalog.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Delete([FromRoute] Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return Success();
    }

    [HttpGet("template")]
    [HasPermission(Permissions.Catalog.Manage)]
    public IActionResult DownloadTemplate()
        => Excel(service.BuildTemplate(), "PositionsImportTemplate.xlsx");

    [HttpPost("import")]
    [HasPermission(Permissions.Catalog.Manage)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ResponseData<ImportResultDto>>> Import(IFormFile file, CancellationToken ct)
    {
        await using var stream = OpenUpload(file);
        return Success(await service.ImportAsync(stream, ct));
    }
}
