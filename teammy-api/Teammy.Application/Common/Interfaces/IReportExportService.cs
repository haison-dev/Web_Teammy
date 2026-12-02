using Teammy.Application.Reports.Dtos;

namespace Teammy.Application.Common.Interfaces;

/// <summary>Tạo tệp Excel báo cáo.</summary>
public interface IReportExportService
{
    Task<ReportFileResult> ExportAsync(ReportRequest request, CancellationToken ct);
}
