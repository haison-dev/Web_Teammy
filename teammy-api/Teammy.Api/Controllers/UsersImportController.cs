using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Users.Import.Dtos;

namespace Teammy.Api.Controllers;

[Route("api/users/import")]
[Authorize(Roles = "admin")]
public sealed class UsersImportController(IUserImportService service) : BaseApiController
{
    private static readonly string[] AllowedContentTypes =
    [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "application/octet-stream"
    ];

    [HttpGet("template")]
    public async Task<IActionResult> DownloadTemplate(CancellationToken ct)
        => Excel(await service.BuildTemplateAsync(ct), "TeammyUsersTemplate.xlsx");

    [HttpPost]
    [RequestSizeLimit(50_000_000)]
    public async Task<ActionResult<ResponseData<ImportUsersResult>>> Import(IFormFile file, CancellationToken ct)
    {
        await using var stream = OpenUpload(file);
        if (!AllowedContentTypes.Contains(file.ContentType))
            throw new BadRequestException("Loại tệp không hợp lệ.");

        return Success(await service.ImportAsync(stream, CurrentUserId, ct));
    }

    [HttpPost("validate")]
    public async Task<ActionResult<ResponseData<UserImportValidationResult>>> Validate([FromBody] UserImportValidationRequest request, CancellationToken ct)
    {
        if (request.Rows is null)
            throw new BadRequestException("Vui lòng gửi danh sách dòng dữ liệu (Rows).");

        return Success(await service.ValidateRowsAsync(request.Rows, ct));
    }
}
