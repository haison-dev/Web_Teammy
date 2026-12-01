using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Common.Dtos;
using Teammy.Application.Skills.Dtos;
using Teammy.Application.Skills.Services;

namespace Teammy.Api.Controllers;

[Route("api/skills")]
public sealed class SkillsController(ISkillDictionaryService service) : BaseApiController
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<IReadOnlyList<SkillDictionaryDto>>>> List(
        [FromQuery] string? role,
        [FromQuery] string? major,
        CancellationToken ct)
        => Success(await service.ListAsync(role, major, ct));

    [HttpGet("{token}")]
    [AllowAnonymous]
    public async Task<ActionResult<ResponseData<SkillDictionaryDto>>> Get(string token, CancellationToken ct)
        => Success(await service.GetByTokenAsync(token, ct));

    [HttpPost]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<ResponseData<SkillDictionaryDto>>> Create([FromBody] CreateSkillDictionaryRequest request, CancellationToken ct)
        => Success(await service.CreateAsync(request, ct));

    [HttpPut("{token}")]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<ResponseData<SkillDictionaryDto>>> Update(string token, [FromBody] UpdateSkillDictionaryRequest request, CancellationToken ct)
        => Success(await service.UpdateAsync(token, request, ct));

    [HttpDelete("{token}")]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<ResponseData<object>>> Delete(string token, CancellationToken ct)
    {
        await service.DeleteAsync(token, ct);
        return Success();
    }

    [HttpGet("template")]
    [Authorize(Roles = "admin")]
    public IActionResult DownloadTemplate()
        => Excel(service.BuildTemplate(), "SkillsImportTemplate.xlsx");

    [HttpPost("import")]
    [Authorize(Roles = "admin")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ResponseData<ImportResultDto>>> Import(IFormFile file, CancellationToken ct)
    {
        await using var stream = OpenUpload(file);
        return Success(await service.ImportAsync(stream, ct));
    }
}
