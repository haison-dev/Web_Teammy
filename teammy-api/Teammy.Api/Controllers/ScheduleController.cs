using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Schedule.Dtos;
using Teammy.Application.Schedule.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

/// <summary>Lịch đồ án của học kỳ: mốc review, bảo vệ và các buổi của từng nhóm.</summary>
[Route("api")]
public sealed class ScheduleController(IScheduleService service) : BaseApiController
{
    /// <summary>Các mốc của học kỳ (mặc định học kỳ đang chạy) và các buổi liên quan tới người dùng.</summary>
    [HttpGet("schedule/me")]
    [Authorize]
    public async Task<ActionResult<ResponseData<ScheduleDto>>> Mine([FromQuery] Guid? semesterId, CancellationToken ct)
        => Success(await service.GetMyScheduleAsync(CurrentUserId, semesterId, ct));

    // Admin có business.view xem toàn bộ lịch ở chế độ chỉ đọc.
    [HttpGet("semesters/{semesterId:guid}/schedule")]
    [HasPermission(Permissions.Schedule.Manage, Permissions.Business.View)]
    public async Task<ActionResult<ResponseData<ScheduleDto>>> Semester(Guid semesterId, CancellationToken ct)
        => Success(await service.GetSemesterScheduleAsync(semesterId, ct));

    [HttpGet("semesters/{semesterId:guid}/schedule/groups")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ScheduleGroupOptionDto>>>> Groups(Guid semesterId, CancellationToken ct)
        => Success(await service.ListGroupOptionsAsync(semesterId, ct));

    [HttpPost("semesters/{semesterId:guid}/schedule/milestones")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<CreatedDto>>> CreateMilestone(Guid semesterId, [FromBody] ScheduleMilestoneRequest req, CancellationToken ct)
        => Success(new CreatedDto(await service.CreateMilestoneAsync(semesterId, req, ct)));

    [HttpPut("schedule/milestones/{id:guid}")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<object>>> UpdateMilestone(Guid id, [FromBody] ScheduleMilestoneRequest req, CancellationToken ct)
    {
        await service.UpdateMilestoneAsync(id, req, ct);
        return Success();
    }

    [HttpDelete("schedule/milestones/{id:guid}")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<object>>> DeleteMilestone(Guid id, CancellationToken ct)
    {
        await service.DeleteMilestoneAsync(id, ct);
        return Success();
    }

    [HttpPost("schedule/milestones/{id:guid}/sessions")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<ScheduleSessionSavedDto>>> CreateSession(Guid id, [FromBody] ScheduleSessionRequest req, CancellationToken ct)
        => Success(await service.CreateSessionAsync(id, CurrentUserId, req, ct));

    [HttpGet("schedule/sessions/template")]
    [HasPermission(Permissions.Schedule.Manage)]
    public IActionResult Template() => Excel(service.SessionTemplate(), "lich-do-an.xlsx");

    [HttpPost("schedule/milestones/{id:guid}/sessions/import")]
    [HasPermission(Permissions.Schedule.Manage)]
    [RequestSizeLimit(10_000_000)]
    public async Task<ActionResult<ResponseData<ScheduleImportResultDto>>> Import(Guid id, IFormFile file, CancellationToken ct)
    {
        await using var content = OpenUpload(file);
        return Success(await service.ImportSessionsAsync(id, CurrentUserId, content, ct));
    }

    [HttpPut("schedule/sessions/{id:guid}")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<ScheduleSessionSavedDto>>> UpdateSession(Guid id, [FromBody] ScheduleSessionRequest req, CancellationToken ct)
        => Success(await service.UpdateSessionAsync(id, CurrentUserId, req, ct));

    [HttpDelete("schedule/sessions/{id:guid}")]
    [HasPermission(Permissions.Schedule.Manage)]
    public async Task<ActionResult<ResponseData<object>>> DeleteSession(Guid id, CancellationToken ct)
    {
        await service.DeleteSessionAsync(id, CurrentUserId, ct);
        return Success();
    }
}
