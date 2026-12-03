using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Users.Import.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Users.Services;

namespace Teammy.Api.Controllers;

[Route("api/users/import")]
[HasPermission(Permissions.Users.Manage)]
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
        var operation = await service.ImportAsync(stream, file.ContentType, CurrentUserId, ct);
        Response.Headers.CacheControl = "no-store";
        return Success(operation.Result, operation.Passwords);
    }

    [HttpPost("validate")]
    public async Task<ActionResult<ResponseData<UserImportValidationResult>>> Validate([FromBody] UserImportValidationRequest request, CancellationToken ct)
        => Success(await service.ValidateRowsAsync(request.Rows, ct));
}
