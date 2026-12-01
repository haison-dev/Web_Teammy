using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Announcements.Services;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Api.Controllers;

[Route("api/announcements")]
public sealed class AnnouncementsController(
    IAnnouncementService service,
    IAnnouncementPlanningOverviewService overviewService) : BaseApiController
{
    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<AnnouncementDto>>>> List([FromQuery] bool includeExpired, [FromQuery] bool pinnedOnly, CancellationToken ct)
        => Success(await service.ListAsync(CurrentUserId, new AnnouncementFilter(includeExpired, pinnedOnly), ct));

    [HttpGet("{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<AnnouncementDto>>> Get(Guid id, CancellationToken ct)
        => Success(await service.GetAsync(id, CurrentUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy thông báo."));

    [HttpPost]
    [Authorize(Roles = "mentor,moderator,admin")]
    public async Task<ActionResult<ResponseData<AnnouncementDto>>> Create([FromBody] CreateAnnouncementRequest request, CancellationToken ct)
        => Success(await service.CreateAsync(CurrentUserId, request, ct));

    [HttpGet("recipients-preview")]
    [Authorize(Roles = "mentor,moderator,admin")]
    public async Task<ActionResult<ResponseData<AnnouncementRecipientPreviewDto>>> PreviewRecipients([FromQuery] AnnouncementRecipientPreviewRequest request, CancellationToken ct)
        => Success(await service.PreviewRecipientsAsync(CurrentUserId, request, ct));

    [HttpGet("planning-overview")]
    [Authorize(Roles = "moderator,admin")]
    public async Task<ActionResult<ResponseData<AnnouncementPlanningOverviewDto>>> GetPlanningOverview([FromQuery] Guid majorId, [FromQuery] Guid? semesterId, CancellationToken ct)
        => Success(await overviewService.GetOverviewAsync(new AnnouncementPlanningOverviewRequest(majorId, semesterId), ct));
}
