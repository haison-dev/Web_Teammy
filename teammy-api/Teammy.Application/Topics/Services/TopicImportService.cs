using System.Net.Mail;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Topics.Dtos;

namespace Teammy.Application.Topics.Services;

public sealed class TopicImportService(
    ITopicImportPackageReader packageReader,
    ITopicWriteRepository topics,
    ITopicReadOnlyQueries topicQueries,
    ISemesterWriteRepository semesters,
    IMentorLookupService mentorLookup,
    ITopicMentorService topicMentors,
    IUnitOfWork unitOfWork) : ITopicImportService
{
    private const string InvalidStatus = "Status phải là open, closed hoặc archived";

    public Task<byte[]> BuildTemplateAsync(CancellationToken ct) => packageReader.BuildTemplateAsync(ct);

    public async Task<TopicImportResult> ImportAsync(Stream package, Guid currentUserId, CancellationToken ct)
    {
        var total = 0;
        var created = 0;
        var updated = 0;
        var seenTitles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var errors = new List<string>();

        await foreach (var row in packageReader.ReadRowsAsync(package, ct))
        {
            total++;
            var createdTopic = await ImportRowAsync(row, currentUserId, seenTitles, errors, ct);
            if (createdTopic == true) created++;
            if (createdTopic == false) updated++;
        }

        return new TopicImportResult(total, created, updated, total - created - updated, errors);
    }

    private async Task<bool?> ImportRowAsync(TopicImportPackageRow row, Guid actorId, HashSet<string> seenTitles,
        List<string> errors, CancellationToken ct)
    {
        var data = row.Data;
        var semester = data.SemesterCode?.Trim();
        var title = data.Title?.Trim();
        if (string.IsNullOrEmpty(semester)) return SkipRow(errors, data.RowNumber, "thiếu SemesterCode");
        if (string.IsNullOrEmpty(title)) return SkipRow(errors, data.RowNumber, "thiếu Title");
        if (!AddTitle(seenTitles, semester, title))
            return SkipRow(errors, data.RowNumber, $"Title '{title}' bị trùng trong học kỳ '{semester}' (không được phép)");

        var semesterError = ValidateSemester(semester);
        if (semesterError is not null)
            return SkipRow(errors, data.RowNumber, $"SemesterCode '{semester}' không hợp lệ ({semesterError})");

        var (majorId, majorError) = await FindMajorAsync(data.MajorName, ct);
        if (majorError is not null) return SkipRow(errors, data.RowNumber, majorError);

        var status = NormalizeStatus(data.Status);
        if (status is null) return SkipRow(errors, data.RowNumber, InvalidStatus);

        var mentorIds = new List<Guid>();
        foreach (var email in data.MentorEmails ?? [])
        {
            var (mentorId, error) = await FindMentorAsync(email, ct);
            if (mentorId is Guid id) mentorIds.Add(id);
            else errors.Add($"Dòng {data.RowNumber}: lỗi mentor '{email}': {error}");
        }

        return await unitOfWork.ExecuteAsync(async () =>
        {
            var semesterId = await semesters.EnsureByCodeAsync(semester, ct);
            var (id, created) = await topics.UpsertAsync(semesterId, title,
                string.IsNullOrWhiteSpace(data.Description) ? null : data.Description.Trim(),
                status, majorId, row.SkillTags, actorId, ct);
            await topicMentors.ReplaceMentorsAsync(id, mentorIds, ct);
            return created;
        }, ct);
    }

    public async Task<TopicImportValidationResult> ValidateRowsAsync(IReadOnlyList<TopicImportPayloadRow> rows, CancellationToken ct)
    {
        var validations = new List<TopicImportRowValidation>(rows.Count);
        var titles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var majors = new Dictionary<string, (Guid? Id, string? Error)>(StringComparer.OrdinalIgnoreCase);
        var mentors = new Dictionary<string, (Guid? Id, string? Error)>(StringComparer.OrdinalIgnoreCase);

        foreach (var row in rows)
        {
            ct.ThrowIfCancellationRequested();
            var rowNumber = row.RowNumber > 0 ? row.RowNumber : validations.Count + 1;
            var semester = row.SemesterCode?.Trim() ?? "";
            var title = row.Title?.Trim() ?? "";
            var emails = row.MentorEmails ?? [];

            if (IsEmpty(row, semester, title, emails))
            {
                const string empty = "Dòng trống";
                validations.Add(new TopicImportRowValidation(rowNumber, false,
                    TopicImportColumns.All.Select(column => Column(column, empty)).ToList(), [empty]));
                continue;
            }

            var titleError = title.Length == 0 ? "Vui lòng nhập tiêu đề." : null;
            if (titleError is null && semester.Length > 0 && !AddTitle(titles, semester, title))
                titleError = "Title bị trùng trong cùng SemesterCode";

            var majorName = row.MajorName?.Trim() ?? "";
            if (!majors.TryGetValue(majorName, out var major))
                majors[majorName] = major = await FindMajorAsync(majorName, ct);

            var columns = new[]
            {
                Column(TopicImportColumns.SemesterCode, ValidateSemester(semester)),
                Column(TopicImportColumns.Title, titleError),
                Column(TopicImportColumns.Description, null),
                Column(TopicImportColumns.Status, NormalizeStatus(row.Status) is null ? InvalidStatus : null),
                Column(TopicImportColumns.MajorName, major.Error),
                Column(TopicImportColumns.MentorEmails, await ValidateMentorsAsync(emails, mentors, ct)),
            };
            validations.Add(new TopicImportRowValidation(rowNumber, columns.All(c => c.IsValid), columns, []));
        }

        var valid = validations.Count(row => row.IsValid);
        return new TopicImportValidationResult(new TopicValidationSummary(rows.Count, valid, rows.Count - valid), validations);
    }

    private async Task<string?> ValidateMentorsAsync(IReadOnlyList<string> emails,
        Dictionary<string, (Guid? Id, string? Error)> cache, CancellationToken ct)
    {
        var errors = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in emails)
        {
            var email = raw?.Trim();
            if (string.IsNullOrEmpty(email)) continue;
            if (!seen.Add(email)) errors.Add($"Email mentor '{email}' bị trùng");
            else if (!MailAddress.TryCreate(email, out _)) errors.Add($"Email mentor '{email}' sai định dạng");
            else
            {
                if (!cache.TryGetValue(email, out var mentor))
                    cache[email] = mentor = await FindMentorAsync(email, ct);
                if (mentor.Error is not null) errors.Add(mentor.Error);
            }
        }
        return errors.Count == 0 ? null : string.Join("; ", errors);
    }

    private async Task<(Guid? Id, string? Error)> FindMentorAsync(string email, CancellationToken ct)
    {
        try
        {
            return (await mentorLookup.GetMentorIdByEmailAsync(email, ct), null);
        }
        catch (AppException ex)
        {
            return (null, ex.Message);
        }
    }

    private async Task<(Guid? Id, string? Error)> FindMajorAsync(string? name, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(name)) return (null, null);
        var id = await topicQueries.FindMajorIdByNameAsync(name.Trim(), ct);
        return (id, id is null ? $"Không tìm thấy chuyên ngành '{name}'" : null);
    }

    private static string? ValidateSemester(string semester)
    {
        if (semester.Length == 0) return "Vui lòng nhập SemesterCode";
        try
        {
            _ = SemesterCode.Parse(semester);
            return null;
        }
        catch (AppException ex)
        {
            return ex.Message;
        }
    }

    private static string? NormalizeStatus(string? value)
    {
        var status = value?.Trim().ToLowerInvariant();
        return status switch
        {
            null or "" => "open",
            "open" or "closed" or "archived" => status,
            _ => null,
        };
    }

    private static bool AddTitle(HashSet<string> titles, string semester, string title) => titles.Add($"{semester}|{title}");

    private static bool IsEmpty(TopicImportPayloadRow row, string semester, string title, IReadOnlyList<string> emails)
        => semester.Length == 0 && title.Length == 0 && string.IsNullOrWhiteSpace(row.Description)
           && string.IsNullOrWhiteSpace(row.Status) && string.IsNullOrWhiteSpace(row.MajorName) && emails.All(string.IsNullOrWhiteSpace);

    private static TopicColumnValidation Column(string column, string? error) => new(column, error is null, error);

    private static bool? SkipRow(List<string> errors, int rowNumber, string error)
    {
        errors.Add($"Dòng {rowNumber}: {error}");
        return null;
    }
}
