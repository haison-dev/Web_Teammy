using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Users.Import.Dtos;
using Teammy.Application.Users.Services;

namespace Teammy.Api.Controllers;

[Route("api/users/import")]
[Authorize(Roles = "admin")]
public sealed class UsersImportController(IUserImportService service) : BaseApiController
{
    [HttpGet("template")]
    public async Task<IActionResult> DownloadTemplate(CancellationToken ct)
        => Excel(await service.BuildTemplateAsync(ct), "TeammyUsersTemplate.xlsx");

    [HttpPost]
    [RequestSizeLimit(50_000_000)]
    public async Task<ActionResult<ResponseData<ImportUsersResult>>> Import(IFormFile file, CancellationToken ct)
    {
        await using var stream = OpenUpload(file);
        return Success(await service.ImportAsync(stream, file.ContentType, CurrentUserId, ct));
    }

    [HttpPost("validate")]
    public async Task<ActionResult<ResponseData<UserImportValidationResult>>> Validate([FromBody] UserImportValidationRequest request, CancellationToken ct)
        => Success(await service.ValidateRowsAsync(request.Rows, ct));
}
