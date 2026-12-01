using Teammy.Application.Common.Interfaces;
using Teammy.Application.Reports.Dtos;

namespace Teammy.Application.Reports.Services;

public sealed class ReportService(
    IReportExportService exporter,
    ISemesterReadOnlyQueries semesters,
    IMajorReadOnlyQueries majors,
    IGroupReadOnlyQueries groups,
    ITopicReadOnlyQueries topics) : IReportService
{
    public async Task<ReportSummaryResponse> GetSummaryAsync(Guid? semesterId, Guid? majorId, CancellationToken ct)
    {
        var matchingGroups = (await groups.ListGroupsAsync(status: null, majorId: majorId, topicId: null, ct))
            .Where(g => !semesterId.HasValue || g.Semester.SemesterId == semesterId.Value)
            .ToList();

        var semesterLabel = semesterId.HasValue
            ? await semesters.GetByIdAsync(semesterId.Value, ct) is { } semester
                ? $"{semester.Season} {semester.Year}"
                : null
            : "All semesters";

        var majorLabel = majorId.HasValue
            ? (await majors.GetAsync(majorId.Value, ct))?.MajorName
            : "All majors";

        var matchingTopics = await topics.GetAllAsync(
            q: null, semesterId, status: null, majorId, ownerUserId: null, ct);

        return new ReportSummaryResponse
        {
            Filter = new ReportSummaryFilterDto(semesterLabel, majorLabel),
            Metrics =
            [
                new ReportSummaryMetricDto("Groups", matchingGroups.Count, "Total number of study groups formed"),
                new ReportSummaryMetricDto("Members", matchingGroups.Sum(g => g.CurrentMembers), "Total active members across all groups"),
                new ReportSummaryMetricDto("Topics", matchingTopics.Count, "Number of unique study topics")
            ]
        };
    }

    public Task<ReportFileResult> ExportAsync(ReportExportRequest request, CancellationToken ct)
        => exporter.ExportAsync(new ReportRequest
        {
            SemesterId = request.SemesterId,
            MajorId = request.MajorId,
            IncludeGroups = true,
            IncludeGroupMembers = true,
            IncludeRecruitmentPosts = true,
            IncludeMilestones = true,
            IncludeTasks = true,
            IncludeActivityLogs = true,
            ActivityLogLimit = 200,
            StartDateUtc = request.StartDate?.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
            // Tính cả ngày kết thúc: lấy mọi dữ liệu trước 0 giờ ngày hôm sau.
            EndDateUtc = request.EndDate?.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc)
        }, ct);
}
