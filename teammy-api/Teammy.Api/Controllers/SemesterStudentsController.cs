using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Semesters.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Semesters.Services;

namespace Teammy.Api.Controllers;

[Route("api/semesters/{semesterId:guid}/students")]
public sealed class SemesterStudentsController(ISemesterStudentService service) : BaseApiController
{
    // Admin có business.view xem danh sách ở chế độ chỉ đọc; mọi thao tác ghi vẫn cần semesters.students.
    [HttpGet]
    [HasPermission(Permissions.Semesters.Students, Permissions.Business.View)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<SemesterStudentDto>>>> List(Guid semesterId, CancellationToken ct)
        => Success(await service.ListAsync(semesterId, ct));

    [HttpGet("candidates")]
    [HasPermission(Permissions.Semesters.Students)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<EnrollmentCandidateDto>>>> SearchCandidates(Guid semesterId, string? q, CancellationToken ct)
        => Success(await service.SearchCandidatesAsync(semesterId, q, ct));

    [HttpPost]
    [HasPermission(Permissions.Semesters.Students)]
    public async Task<ActionResult<ResponseData<int>>> Enroll(Guid semesterId, EnrollStudentsRequest request, CancellationToken ct)
        => Success(await service.EnrollAsync(semesterId, request, CurrentUserId, ct));

    [HttpGet("template")]
    [HasPermission(Permissions.Semesters.Students)]
    public IActionResult Template() => Excel(service.Template(), "danh-sach-sinh-vien.xlsx");

    [HttpPost("import")]
    [HasPermission(Permissions.Semesters.Students)]
    [RequestSizeLimit(50_000_000)]
    public async Task<IActionResult> Import(Guid semesterId, IFormFile file, CancellationToken ct)
    {
        await using var content = OpenUpload(file);
        var passwords = await service.ImportAsync(semesterId, content, CurrentUserId, ct);
        Response.Headers.CacheControl = "no-store";
        return Excel(passwords, "mat-khau-tam.xlsx");
    }

    [HttpPost("{userId:guid}/temp-password")]
    [HasPermission(Permissions.Semesters.Students)]
    public async Task<IActionResult> Reissue(Guid semesterId, Guid userId, CancellationToken ct)
    {
        var passwords = await service.ReissueAsync(semesterId, userId, CurrentUserId, ct);
        Response.Headers.CacheControl = "no-store";
        return Excel(passwords, "mat-khau-tam.xlsx");
    }
}
