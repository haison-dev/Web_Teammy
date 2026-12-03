using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Common.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Majors.Services;

namespace Teammy.Api.Controllers;

[Route("api/majors")]
public sealed class MajorsController(IMajorService service) : BaseApiController
{
    public sealed record CreateMajorRequest(string Name);
    public sealed record UpdateMajorRequest(string Name);

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<IReadOnlyList<MajorDto>>>> List(CancellationToken ct)
        => Success(await service.ListAsync(ct));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<MajorDto>>> GetById([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.GetAsync(id, ct));

    [HttpPost]
    [HasPermission(Permissions.Catalog.Manage)]
    public async Task<ActionResult<ResponseData<CreatedDto>>> Create([FromBody] CreateMajorRequest req, CancellationToken ct)
        => Success(new CreatedDto(await service.CreateAsync(req.Name, ct)));

    [HttpPut("{id:guid}")]
    [HasPermission(Permissions.Catalog.Manage)]
    public async Task<ActionResult<ResponseData<object>>> Update([FromRoute] Guid id, [FromBody] UpdateMajorRequest req, CancellationToken ct)
    {
        await service.UpdateAsync(id, req.Name, ct);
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
        => Excel(service.BuildTemplate(), "MajorsImportTemplate.xlsx");

    [HttpPost("import")]
    [HasPermission(Permissions.Catalog.Manage)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ResponseData<ImportResultDto>>> Import(IFormFile file, CancellationToken ct)
    {
        await using var stream = OpenUpload(file);
        return Success(await service.ImportAsync(stream, ct));
    }
}
