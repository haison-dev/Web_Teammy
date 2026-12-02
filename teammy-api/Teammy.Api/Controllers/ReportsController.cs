using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Reports.Dtos;
using Teammy.Application.Reports.Services;

namespace Teammy.Api.Controllers;

[Route("api/reports")]
public sealed class ReportsController(IReportService service) : BaseApiController
{
    [HttpGet("options")]
    [Authorize(Roles = "admin,moderator")]
    public async Task<ActionResult<ResponseData<ReportSummaryResponse>>> GetSummary([FromQuery] Guid? semesterId, [FromQuery] Guid? majorId, CancellationToken ct)
        => Success(await service.GetSummaryAsync(semesterId, majorId, ct));

    [HttpPost("export")]
    [Authorize(Roles = "admin,moderator")]
    public async Task<IActionResult> Export([FromBody] ReportExportRequest request, CancellationToken ct)
    {
        var report = await service.ExportAsync(request, ct);
        return Excel(report.Content, report.FileName);
    }
}
