using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.ProjectTracking.Dtos;
using Teammy.Application.ProjectTracking.Services;

namespace Teammy.Api.Controllers;

[Route("api/groups/{groupId:guid}/tracking")]
public sealed class ProjectTrackingController(IProjectTrackingService service) : BaseApiController
{
    // Backlog
    [HttpGet("backlog")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<BacklogItemVm>>>> ListBacklog(Guid groupId, CancellationToken ct)
        => Success(await service.ListBacklogAsync(groupId, CurrentUserId, ct));

    [HttpPost("backlog")]
    [Authorize]
    public async Task<ActionResult<ResponseData<Guid>>> CreateBacklogItem(Guid groupId, [FromBody] CreateBacklogItemRequest req, CancellationToken ct)
        => Success(await service.CreateBacklogItemAsync(groupId, CurrentUserId, req, ct));

    [HttpPut("backlog/{backlogItemId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UpdateBacklogItem(Guid groupId, Guid backlogItemId, [FromBody] UpdateBacklogItemRequest req, CancellationToken ct)
    {
        await service.UpdateBacklogItemAsync(groupId, backlogItemId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("backlog/{backlogItemId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> ArchiveBacklogItem(Guid groupId, Guid backlogItemId, CancellationToken ct)
    {
        await service.ArchiveBacklogItemAsync(groupId, backlogItemId, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("backlog/{backlogItemId:guid}/promote")]
    [Authorize]
    public async Task<ActionResult<ResponseData<Guid>>> PromoteBacklogItem(Guid groupId, Guid backlogItemId, [FromBody] PromoteBacklogItemRequest req, CancellationToken ct)
        => Success(await service.PromoteBacklogItemAsync(groupId, backlogItemId, CurrentUserId, req, ct));

    // Cột mốc
    [HttpGet("milestones")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<MilestoneVm>>>> ListMilestones(Guid groupId, CancellationToken ct)
        => Success(await service.ListMilestonesAsync(groupId, CurrentUserId, ct));

    [HttpPost("milestones")]
    [Authorize]
    public async Task<ActionResult<ResponseData<Guid>>> CreateMilestone(Guid groupId, [FromBody] CreateMilestoneRequest req, CancellationToken ct)
        => Success(await service.CreateMilestoneAsync(groupId, CurrentUserId, req, ct));

    [HttpPut("milestones/{milestoneId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UpdateMilestone(Guid groupId, Guid milestoneId, [FromBody] UpdateMilestoneRequest req, CancellationToken ct)
    {
        await service.UpdateMilestoneAsync(groupId, milestoneId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("milestones/{milestoneId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> DeleteMilestone(Guid groupId, Guid milestoneId, CancellationToken ct)
    {
        await service.DeleteMilestoneAsync(groupId, milestoneId, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("milestones/{milestoneId:guid}/items")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> AssignMilestoneItems(Guid groupId, Guid milestoneId, [FromBody] AssignMilestoneItemsRequest req, CancellationToken ct)
    {
        await service.AssignMilestoneItemsAsync(groupId, milestoneId, CurrentUserId, req, ct);
        return Success();
    }

    [HttpDelete("milestones/{milestoneId:guid}/items/{backlogItemId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> RemoveMilestoneItem(Guid groupId, Guid milestoneId, Guid backlogItemId, CancellationToken ct)
    {
        await service.RemoveMilestoneItemAsync(groupId, milestoneId, backlogItemId, CurrentUserId, ct);
        return Success();
    }

    // Báo cáo
    [HttpGet("reports/project")]
    [Authorize]
    public async Task<ActionResult<ResponseData<ProjectReportVm>>> GetProjectReport(Guid groupId, [FromQuery] Guid? milestoneId, CancellationToken ct)
        => Success(await service.GetProjectReportAsync(groupId, CurrentUserId, milestoneId, ct));

    /// <summary>Đánh giá thành viên trong khoảng from..to (không truyền thì tính toàn bộ thời gian của nhóm).</summary>
    [HttpGet("performance")]
    [Authorize]
    public async Task<ActionResult<ResponseData<MemberPerformanceReportVm>>> GetMemberPerformance(Guid groupId, [FromQuery] MemberPerformanceQuery query, CancellationToken ct)
        => Success(await service.GetMemberPerformanceAsync(groupId, CurrentUserId, query, ct));

    // Xử lý cột mốc quá hạn
    [HttpGet("milestones/{milestoneId:guid}/overdue-actions")]
    [Authorize]
    public async Task<ActionResult<ResponseData<MilestoneOverdueActionsVm>>> GetMilestoneOverdueActions(Guid groupId, Guid milestoneId, CancellationToken ct)
        => Success(await service.GetMilestoneOverdueActionsAsync(groupId, milestoneId, CurrentUserId, ct));

    [HttpPost("milestones/{milestoneId:guid}/extend")]
    [Authorize]
    public async Task<ActionResult<ResponseData<MilestoneActionResultVm>>> ExtendMilestone(Guid groupId, Guid milestoneId, [FromBody] ExtendMilestoneRequest req, CancellationToken ct)
        => Success(await service.ExtendMilestoneAsync(groupId, milestoneId, CurrentUserId, req, ct));

    [HttpPost("milestones/{milestoneId:guid}/move-tasks")]
    [Authorize]
    public async Task<ActionResult<ResponseData<MilestoneActionResultVm>>> MoveMilestoneTasks(Guid groupId, Guid milestoneId, [FromBody] MoveMilestoneTasksRequest req, CancellationToken ct)
        => Success(await service.MoveMilestoneTasksAsync(groupId, milestoneId, CurrentUserId, req, ct));

    // Dòng thời gian
    [HttpGet("timeline")]
    [Authorize]
    public async Task<ActionResult<ResponseData<TimelineVm>>> GetTimeline(Guid groupId, [FromQuery] DateOnly? startDate, [FromQuery] DateOnly? endDate, CancellationToken ct)
        => Success(await service.GetTimelineAsync(groupId, CurrentUserId, startDate, endDate, ct));
}
