using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Semesters.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Semesters.Services;

namespace Teammy.Api.Controllers;

[Route("api/semesters/{semesterId:guid}/students")]
[HasPermission(Permissions.Semesters.Students)]
public sealed class SemesterStudentsController(ISemesterStudentService service) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ResponseData<IReadOnlyList<SemesterStudentDto>>>> List(Guid semesterId, CancellationToken ct)
        => Success(await service.ListAsync(semesterId, ct));

    [HttpGet("candidates")]
    public async Task<ActionResult<ResponseData<IReadOnlyList<EnrollmentCandidateDto>>>> SearchCandidates(Guid semesterId, string? q, CancellationToken ct)
        => Success(await service.SearchCandidatesAsync(semesterId, q, ct));

    [HttpPost]
    public async Task<ActionResult<ResponseData<int>>> Enroll(Guid semesterId, EnrollStudentsRequest request, CancellationToken ct)
        => Success(await service.EnrollAsync(semesterId, request, CurrentUserId, ct));

    [HttpGet("template")]
    public IActionResult Template() => Excel(service.Template(), "danh-sach-sinh-vien.xlsx");

    [HttpPost("import")]
    [RequestSizeLimit(50_000_000)]
    public async Task<IActionResult> Import(Guid semesterId, IFormFile file, CancellationToken ct)
    {
        await using var content = OpenUpload(file);
        var passwords = await service.ImportAsync(semesterId, content, CurrentUserId, ct);
        Response.Headers.CacheControl = "no-store";
        return Excel(passwords, "mat-khau-tam.xlsx");
    }

    [HttpPost("{userId:guid}/temp-password")]
    public async Task<IActionResult> Reissue(Guid semesterId, Guid userId, CancellationToken ct)
    {
        var passwords = await service.ReissueAsync(semesterId, userId, CurrentUserId, ct);
        Response.Headers.CacheControl = "no-store";
        return Excel(passwords, "mat-khau-tam.xlsx");
    }
}
