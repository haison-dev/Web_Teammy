using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Reports.Dtos;
using Teammy.Domain.Authorization;
using Teammy.Application.Reports.Services;

namespace Teammy.Api.Controllers;

[Route("api/reports")]
public sealed class ReportsController(IReportService service) : BaseApiController
{
    [HttpGet("options")]
    [HasPermission(Permissions.Reports.Export, Permissions.Business.View)]
    public async Task<ActionResult<ResponseData<ReportSummaryResponse>>> GetSummary([FromQuery] Guid? semesterId, [FromQuery] Guid? majorId, CancellationToken ct)
        => Success(await service.GetSummaryAsync(semesterId, majorId, ct));

    // Xuất báo cáo chỉ đọc dữ liệu nên người có business.view cũng dùng được.
    [HttpPost("export")]
    [HasPermission(Permissions.Reports.Export, Permissions.Business.View)]
    public async Task<IActionResult> Export([FromBody] ReportExportRequest request, CancellationToken ct)
    {
        var report = await service.ExportAsync(request, ct);
        return Excel(report.Content, report.FileName);
    }
}
