using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Meetings.Dtos;
using Teammy.Application.Meetings.Services;

namespace Teammy.Api.Controllers;

[Route("api")]
public sealed class MeetingsController(IMeetingService service) : BaseApiController
{
    /// <summary>Lịch rảnh và lịch hẹn của mentor trong tuần bắt đầu từ weekStart.</summary>
    [HttpGet("mentors/{mentorId:guid}/schedule")]
    [Authorize]
    public async Task<ActionResult<ResponseData<MentorWeekDto>>> GetSchedule(Guid mentorId, [FromQuery] DateTime weekStart, CancellationToken ct)
        => Success(await service.GetMentorWeekAsync(mentorId, CurrentUserId, weekStart, ct));

    /// <summary>Lịch hẹn sắp tới của người dùng, không phụ thuộc tuần đang xem.</summary>
    [HttpGet("meetings/upcoming")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<MeetingDto>>>> Upcoming(CancellationToken ct)
        => Success(await service.ListUpcomingAsync(CurrentUserId, ct));

    [HttpPut("mentors/me/availability")]
    [Authorize(Roles = "mentor")]
    public async Task<ActionResult<ResponseData<object>>> SaveAvailability([FromBody] SaveAvailabilityRequest req, CancellationToken ct)
    {
        await service.SaveAvailabilityAsync(CurrentUserId, req, ct);
        return Success();
    }

    /// <summary>Chép giờ rảnh của tuần weekStart sang các tuần sau (tối đa 12 tuần).</summary>
    [HttpPost("mentors/me/availability/repeat")]
    [Authorize(Roles = "mentor")]
    public async Task<ActionResult<ResponseData<CountDto>>> RepeatAvailability([FromBody] RepeatAvailabilityRequest req, CancellationToken ct)
        => Success(new CountDto(await service.RepeatAvailabilityAsync(CurrentUserId, req, ct)));

    [HttpPost("groups/{groupId:guid}/meetings")]
    [Authorize]
    public async Task<ActionResult<ResponseData<CreatedDto>>> Create(Guid groupId, [FromBody] CreateMeetingRequest req, CancellationToken ct)
        => Success(new CreatedDto(await service.CreateAsync(groupId, CurrentUserId, req, ct)));

    [HttpPut("meetings/{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Update(Guid id, [FromBody] UpdateMeetingRequest req, CancellationToken ct)
    {
        await service.UpdateAsync(id, CurrentUserId, req, ct);
        return Success();
    }

    [HttpPost("meetings/{id:guid}/reschedule")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Reschedule(Guid id, [FromBody] RescheduleMeetingRequest req, CancellationToken ct)
    {
        await service.RescheduleAsync(id, CurrentUserId, req, ct);
        return Success();
    }

    [HttpPost("meetings/{id:guid}/confirm")]
    [Authorize(Roles = "mentor")]
    public async Task<ActionResult<ResponseData<object>>> Confirm(Guid id, [FromBody] MeetingVersionRequest req, CancellationToken ct)
    {
        await service.ConfirmAsync(id, CurrentUserId, req.RowVersion, ct);
        return Success();
    }

    [HttpPost("meetings/{id:guid}/reject")]
    [Authorize(Roles = "mentor")]
    public async Task<ActionResult<ResponseData<object>>> Reject(Guid id, [FromBody] MeetingVersionRequest req, CancellationToken ct)
    {
        await service.RejectAsync(id, CurrentUserId, req.RowVersion, ct);
        return Success();
    }

    [HttpPost("meetings/{id:guid}/cancel")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Cancel(Guid id, [FromBody] MeetingVersionRequest req, CancellationToken ct)
    {
        await service.CancelAsync(id, CurrentUserId, req.RowVersion, ct);
        return Success();
    }
}
