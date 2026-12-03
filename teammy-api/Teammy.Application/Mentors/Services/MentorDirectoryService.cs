using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Mentors.Dtos;

namespace Teammy.Application.Mentors.Services;

public interface IMentorDirectoryService
{
    Task<MentorDirectoryDto> ListAsync(Guid currentUserId, MentorDirectoryQuery query, CancellationToken ct);
}

public sealed class MentorDirectoryService(
    IMentorQueries mentorQueries,
    IStudentSemesterReadOnlyQueries studentSemesterQueries,
    ISemesterReadOnlyQueries semesterQueries) : IMentorDirectoryService
{
    public async Task<MentorDirectoryDto> ListAsync(Guid currentUserId, MentorDirectoryQuery query, CancellationToken ct)
    {
        var semesterId = query.SemesterId
            ?? await studentSemesterQueries.GetCurrentSemesterIdAsync(currentUserId, ct)
            ?? (await semesterQueries.GetActiveAsync(ct))?.SemesterId;
        if (semesterId is null)
            return new MentorDirectoryDto(null, []);

        var policy = await semesterQueries.GetPolicyAsync(semesterId.Value, ct);
        var maxGroups = policy?.MaxGroupsPerMentor ?? MentorPolicy.DefaultMaxGroupsPerSemester;
        var rows = await mentorQueries.ListDirectoryAsync(semesterId.Value, ct);
        var keyword = query.Q?.Trim();

        var items = rows
            .Where(r => query.MajorId is null || r.MajorId == query.MajorId)
            .Where(r => string.IsNullOrEmpty(keyword) || Matches(r, keyword))
            .Select(r => new MentorDirectoryItemDto(
                r.MentorId, r.DisplayName, r.AvatarUrl, r.AcademicTitle, r.Department, r.MajorId, r.MajorName, r.ResearchAreas, r.Topics,
                r.GroupCount, maxGroups, r.GroupCount < maxGroups))
            .Where(m => !query.AvailableOnly || m.IsAvailable)
            // Mentor còn nhận nhóm lên trước, rồi tới người có nhiều đề tài đang mở.
            .OrderByDescending(m => m.IsAvailable)
            .ThenByDescending(m => m.Topics.Count(t => string.Equals(t.Status, "open", StringComparison.OrdinalIgnoreCase)))
            .ThenBy(m => m.DisplayName, StringComparer.CurrentCultureIgnoreCase)
            .ToList();

        return new MentorDirectoryDto(semesterId, items);
    }

    private static bool Matches(MentorDirectoryRow row, string keyword)
        => row.DisplayName.Contains(keyword, StringComparison.CurrentCultureIgnoreCase)
           || (row.Department?.Contains(keyword, StringComparison.CurrentCultureIgnoreCase) ?? false)
           || row.ResearchAreas.Any(s => s.Contains(keyword, StringComparison.CurrentCultureIgnoreCase))
           || row.Topics.Any(t => t.Title.Contains(keyword, StringComparison.CurrentCultureIgnoreCase));
}
