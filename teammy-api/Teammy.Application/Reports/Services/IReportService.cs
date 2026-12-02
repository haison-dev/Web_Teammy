using Teammy.Application.Reports.Dtos;

namespace Teammy.Application.Reports.Services;

public interface IReportService
{
    Task<ReportSummaryResponse> GetSummaryAsync(Guid? semesterId, Guid? majorId, CancellationToken ct);
    Task<ReportFileResult> ExportAsync(ReportExportRequest request, CancellationToken ct);
}
