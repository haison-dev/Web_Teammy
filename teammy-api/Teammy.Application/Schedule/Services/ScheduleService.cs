using System.Globalization;
using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Schedule.Dtos;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Schedule.Services;

public sealed class ScheduleService(
    IScheduleQueries queries,
    IScheduleRepository repository,
    ISemesterReadOnlyQueries semesters,
    ISemesterRepository semesterLocks,
    IGroupReadOnlyQueries groups,
    IGroupAccessQueries groupAccess,
    IMentorQueries mentors,
    ISpreadsheetService spreadsheets,
    IUnitOfWork unitOfWork,
    IActivityLogService activityLog,
    ILogger<ScheduleService> logger) : IScheduleService
{
    private const int MaxNameLength = 200;
    private const int MaxDescriptionLength = 1000;
    private const int MaxRoomLength = 100;
    private const int MaxNoteLength = 500;
    private const int MaxLecturers = 10;
    private const int MaxSortOrder = 100;
    private const int MaxImportRows = 500;
    private static readonly TimeSpan MaxSessionLength = TimeSpan.FromHours(12);

    private static readonly string[] Kinds = ["review", "defense"];
    private static readonly string[] Headers = ["GroupName", "Date", "StartTime", "EndTime", "Room", "LecturerEmails", "Note"];
    private static readonly string[] DateFormats = ["yyyy-MM-dd", "d/M/yyyy", "dd/MM/yyyy"];
    private static readonly string[] TimeFormats = ["H:mm", "HH:mm", "H:mm:ss", "HH:mm:ss"];

    public async Task<ScheduleDto> GetSemesterScheduleAsync(Guid semesterId, CancellationToken ct)
    {
        await RequireSemesterAsync(semesterId, ct);
        return new ScheduleDto(semesterId, await queries.ListMilestonesAsync(semesterId, ct), await queries.ListSessionsAsync(semesterId, ct));
    }

    public async Task<ScheduleDto> GetMyScheduleAsync(Guid userId, Guid? semesterId, CancellationToken ct)
    {
        var id = semesterId is Guid chosen ? (await RequireSemesterAsync(chosen, ct)).SemesterId : (await semesters.GetActiveAsync(ct))?.SemesterId;
        if (id is not Guid sid)
            return new ScheduleDto(null, [], []);
        return new ScheduleDto(sid, await queries.ListMilestonesAsync(sid, ct), await queries.ListSessionsForUserAsync(sid, userId, ct));
    }

    public async Task<IReadOnlyList<ScheduleGroupOptionDto>> ListGroupOptionsAsync(Guid semesterId, CancellationToken ct)
    {
        await RequireSemesterAsync(semesterId, ct);
        return await queries.ListGroupOptionsAsync(semesterId, ct);
    }

    public async Task<Guid> CreateMilestoneAsync(Guid semesterId, ScheduleMilestoneRequest req, CancellationToken ct)
    {
        var model = ValidateMilestone(await RequireSemesterAsync(semesterId, ct), req);
        return await repository.CreateMilestoneAsync(model, ct);
    }

    public async Task UpdateMilestoneAsync(Guid milestoneId, ScheduleMilestoneRequest req, CancellationToken ct)
    {
        var milestone = await RequireMilestoneAsync(milestoneId, ct);

        // Khóa học kỳ để không có buổi mới được xếp trong lúc đổi loại hoặc khoảng ngày của mốc.
        await unitOfWork.ExecuteAsync(async () =>
        {
            var current = await LockMilestoneAsync(milestone, ct);
            var model = ValidateMilestone(await RequireSemesterAsync(current.SemesterId, ct), req);
            if (await queries.GetSessionRangeAsync(milestoneId, ct) is { } range)
            {
                if (model.Kind != current.Kind)
                    throw new ConflictException("Mốc đã có buổi, không thể đổi loại mốc.");
                if (VietnamTime.DateOf(range.FirstStartUtc) < model.StartDate || VietnamTime.DateOf(range.LastStartUtc) > model.EndDate)
                    throw new ConflictException("Khoảng ngày mới phải chứa hết các buổi đã xếp trong mốc.");
            }
            await repository.UpdateMilestoneAsync(milestoneId, model, ct);
        }, ct);
    }

    public async Task DeleteMilestoneAsync(Guid milestoneId, CancellationToken ct)
    {
        var milestone = await RequireMilestoneAsync(milestoneId, ct);
        await unitOfWork.ExecuteAsync(async () =>
        {
            await LockMilestoneAsync(milestone, ct);
            if (await queries.GetSessionRangeAsync(milestoneId, ct) is not null)
                throw new ConflictException("Mốc đã có buổi. Hãy xóa các buổi trước khi xóa mốc.");
            if (await queries.HasDeliverablesAsync(milestoneId, ct))
                throw new ConflictException("Mốc đã có yêu cầu nộp sản phẩm, không xóa được.");
            await repository.DeleteMilestoneAsync(milestoneId, ct);
        }, ct);
    }

    public async Task<ScheduleSessionSavedDto> CreateSessionAsync(Guid milestoneId, Guid actorId, ScheduleSessionRequest req, CancellationToken ct)
    {
        var milestone = await RequireMilestoneAsync(milestoneId, ct);
        var (current, model, saved) = await unitOfWork.ExecuteAsync(async () =>
        {
            var locked = await LockMilestoneAsync(milestone, ct);
            var validated = await ValidateSessionAsync(locked, req, ct);
            return (locked, validated, await SaveSessionAsync(locked, validated, null, ct));
        }, ct);

        await NotifyCreatedAsync(actorId, current, model, saved.SessionId, ct);
        return saved;
    }

    public async Task<ScheduleSessionSavedDto> UpdateSessionAsync(Guid sessionId, Guid actorId, ScheduleSessionRequest req, CancellationToken ct)
    {
        var session = await RequireSessionAsync(sessionId, ct);
        var milestone = await RequireMilestoneAsync(session.MilestoneId, ct);

        var (current, model, saved, previous) = await unitOfWork.ExecuteAsync(async () =>
        {
            var locked = await LockMilestoneAsync(milestone, ct);
            var beforeUpdate = await RequireUpcomingSessionAsync(sessionId, "sửa", ct);
            var validated = await ValidateSessionAsync(locked, req, ct, beforeUpdate);
            return (locked, validated, await SaveSessionAsync(locked, validated, sessionId, ct), beforeUpdate);
        }, ct);

        await NotifyAsync(actorId, "SCHEDULE_SESSION_UPDATED", model.GroupId, sessionId,
            $"Lịch {current.Name} đã thay đổi: {Describe(model)}.", model.LecturerIds, ct, previous);
        return saved;
    }

    public async Task DeleteSessionAsync(Guid sessionId, Guid actorId, CancellationToken ct)
    {
        var session = await RequireSessionAsync(sessionId, ct);
        var milestone = await RequireMilestoneAsync(session.MilestoneId, ct);
        var deleted = await unitOfWork.ExecuteAsync(async () =>
        {
            await LockMilestoneAsync(milestone, ct);
            var current = await RequireUpcomingSessionAsync(sessionId, "xóa", ct);
            await repository.DeleteSessionAsync(sessionId, ct);
            return current;
        }, ct);

        await NotifyAsync(actorId, "SCHEDULE_SESSION_DELETED", deleted.GroupId, sessionId,
            $"Đã hủy buổi {deleted.MilestoneName}: {FormatRange(deleted.StartUtc, deleted.EndUtc, deleted.IsTimeTbd)}.",
            deleted.Lecturers.Select(l => l.UserId).ToArray(), ct);
    }

    public byte[] SessionTemplate()
        => spreadsheets.CreateTemplate("Lịch đồ án", Headers, ["Nhóm A", "2027-03-15", "08:00", "09:30", "P.301", "gv1@example.com; gv2@example.com", ""]);

    public async Task<ScheduleImportResultDto> ImportSessionsAsync(Guid milestoneId, Guid actorId, Stream content, CancellationToken ct)
    {
        var milestone = await RequireMilestoneAsync(milestoneId, ct);
        var rows = spreadsheets.ReadRows(content, Headers);
        if (rows.Count == 0)
            throw new BadRequestException("Tệp lịch đang trống.");
        if (rows.Count > MaxImportRows)
            throw new BadRequestException($"Mỗi lần nhập tối đa {MaxImportRows} buổi.");

        var requests = new List<(int Row, ScheduleSessionRequest Request)>();
        var groupIds = await queries.GetImportGroupIdsAsync(milestone.SemesterId, rows.Select(r => r["GroupName"]).Distinct().ToArray(), ct);
        var emails = rows.SelectMany(LecturerEmails).Select(e => e.ToLowerInvariant()).Distinct().ToArray();
        var userIds = emails.Length == 0 ? new Dictionary<string, Guid>() : await queries.GetImportUserIdsAsync(emails, ct);
        foreach (var row in rows)
        {
            try
            {
                requests.Add((row.Number, ParseRow(row, groupIds, userIds)));
            }
            catch (AppException ex)
            {
                throw RowError(row.Number, ex.Message);
            }
        }

        var created = await unitOfWork.ExecuteAsync(async () =>
        {
            var current = await LockMilestoneAsync(milestone, ct);
            var result = new List<(Guid Id, ScheduleSessionModel Model)>();
            var warnings = new List<string>();
            var groupsInFile = requests.Select(x => x.Request.GroupId).Distinct().ToArray();
            var groupSlots = (await queries.ListGroupSlotsForImportAsync(milestoneId, groupsInFile, ct)).ToList();
            var timedSlots = new List<ScheduleSlotRow>();
            if (requests.Min(x => x.Request.StartUtc) is DateTime from && requests.Max(x => x.Request.EndUtc) is DateTime to)
                timedSlots.AddRange(await queries.ListOverlappingAsync(current.SemesterId, from, to, ct));
            foreach (var (row, request) in requests)
            {
                try
                {
                    var model = await ValidateSessionAsync(current, request, ct);
                    if (!model.IsTimeTbd)
                        CheckOverlappingSlots(model, timedSlots.Where(s => s.StartUtc < model.EndUtc && model.StartUtc < s.EndUtc).ToList());
                    var rowWarnings = CheckGroupSlots(current, model, groupSlots.Where(s => s.GroupId == model.GroupId).ToList());
                    var id = await repository.CreateSessionAsync(model, ct);
                    var slot = new ScheduleSlotRow(id, milestoneId, model.GroupId, model.StartUtc, model.EndUtc, model.Room, model.LecturerIds);
                    groupSlots.Add(slot);
                    if (!model.IsTimeTbd) timedSlots.Add(slot);
                    warnings.AddRange(rowWarnings.Select(w => $"Dòng {row}: {w}"));
                    result.Add((id, model));
                }
                catch (AppException ex)
                {
                    throw RowError(row, ex.Message);
                }
            }
            return (Milestone: current, Sessions: result, Warnings: warnings);
        }, ct);

        foreach (var (id, model) in created.Sessions)
            await NotifyCreatedAsync(actorId, created.Milestone, model, id, ct);
        return new ScheduleImportResultDto(created.Sessions.Count, created.Warnings);
    }

    private static string[] LecturerEmails(SpreadsheetRow row)
        => row["LecturerEmails"].Split([';', ','], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    private static ScheduleSessionRequest ParseRow(SpreadsheetRow row, Dictionary<string, Guid> groupIds, Dictionary<string, Guid> userIds)
    {
        if (!groupIds.TryGetValue(row["GroupName"], out var groupId))
            throw new BadRequestException("Không tìm thấy nhóm có tên này trong học kỳ.");
        var date = ParseDate(row);
        var lecturerIds = new List<Guid>();
        foreach (var email in LecturerEmails(row))
        {
            if (!userIds.TryGetValue(email.ToLowerInvariant(), out var userId))
                throw new BadRequestException($"Không tìm thấy giảng viên có email {email}.");
            lecturerIds.Add(userId);
        }

        return new ScheduleSessionRequest(groupId, ReadTimeUtc(row, "StartTime", date), ReadTimeUtc(row, "EndTime", date, isEndTime: true),
            row["Room"], row["Note"], lecturerIds, date);
    }

    private static DateOnly ParseDate(SpreadsheetRow row)
    {
        if (row.GetDateTime("Date") is { } cell)
            return DateOnly.FromDateTime(cell);
        if (!DateOnly.TryParseExact(row["Date"], DateFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            throw new BadRequestException("Ngày phải có dạng yyyy-MM-dd.");
        return date;
    }

    private static DateTime? ReadTimeUtc(SpreadsheetRow row, string column, DateOnly date, bool isEndTime = false)
    {
        var value = row[column];
        if (value.Length == 0)
            return null;

        var time = row.GetDateTime(column) is { } cell ? TimeOnly.FromDateTime(cell) : ParseTime(value, row.GetNumber(column));
        var utc = VietnamTime.ToUtc(date, time);
        return isEndTime && time == TimeOnly.MinValue && date < DateOnly.MaxValue ? utc.AddDays(1) : utc;
    }

    private static TimeOnly ParseTime(string value, double? number)
    {
        if (TimeOnly.TryParseExact(value, TimeFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var time))
            return time;

        // Excel có thể lưu giờ dưới dạng phần của một ngày (0.375 = 09:00).
        var fraction = number ?? (double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsed) ? parsed : double.NaN);
        if (fraction is not (>= 0 and < 1))
            throw new BadRequestException("Giờ phải có dạng HH:mm.");
        var secondsPerDay = TimeSpan.FromDays(1).TotalSeconds;
        return TimeOnly.FromTimeSpan(TimeSpan.FromSeconds(Math.Min(Math.Round(fraction * secondsPerDay), secondsPerDay - 1)));
    }

    private async Task<ScheduleSessionModel> ValidateSessionAsync(ScheduleMilestoneDto milestone, ScheduleSessionRequest req,
        CancellationToken ct, ScheduleSessionDto? previous = null)
    {
        var (start, end, isTimeTbd) = GetSessionRange(milestone, req, previous);
        var day = VietnamTime.DateOf(start);
        if (day < milestone.StartDate || day > milestone.EndDate)
            throw new BadRequestException($"Buổi phải nằm trong thời gian của mốc, từ {milestone.StartDate:dd/MM/yyyy} đến {milestone.EndDate:dd/MM/yyyy}.");

        var room = req.Room?.Trim();
        if (string.IsNullOrEmpty(room))
            throw new BadRequestException("Vui lòng nhập phòng hoặc địa điểm.");
        if (room.Length > MaxRoomLength)
            throw new BadRequestException($"Phòng không được quá {MaxRoomLength} ký tự.");
        var note = req.Note?.Trim();
        if (note?.Length > MaxNoteLength)
            throw new BadRequestException($"Ghi chú không được quá {MaxNoteLength} ký tự.");

        var group = await groups.GetGroupAsync(req.GroupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (group.SemesterId != milestone.SemesterId)
            throw new BadRequestException("Nhóm không thuộc học kỳ của mốc.");
        if (group.Status == "closed")
            throw new ConflictException("Nhóm đã đóng, không thể xếp lịch.");

        var lecturerIds = await ValidateLecturersAsync(milestone, req.LecturerIds, ct);
        return new ScheduleSessionModel(milestone.MilestoneId, group.Id, start, end, room,
            string.IsNullOrEmpty(note) ? null : note, lecturerIds, isTimeTbd);
    }

    private static (DateTime StartUtc, DateTime EndUtc, bool IsTimeTbd) GetSessionRange(
        ScheduleMilestoneDto milestone, ScheduleSessionRequest req, ScheduleSessionDto? previous)
    {
        if (req.StartUtc is null && req.EndUtc is null && milestone.Kind == "defense" && req.Date is { } date)
        {
            if (date < VietnamTime.DateOf(DateTime.UtcNow) || date == DateOnly.MaxValue)
                throw new BadRequestException("Ngày bảo vệ không hợp lệ hoặc đã qua.");

            // Dùng ranh giới ngày để lọc lịch và xác định ngày đã qua khi trường chưa công bố giờ.
            return (VietnamTime.ToUtc(date, TimeOnly.MinValue), VietnamTime.ToUtc(date.AddDays(1), TimeOnly.MinValue), true);
        }

        if (req.StartUtc is not { } requestedStart || req.EndUtc is not { } requestedEnd)
            throw new BadRequestException("Vui lòng nhập đủ giờ bắt đầu và giờ kết thúc.");

        var start = UtcTime.ToUtc(requestedStart);
        var end = UtcTime.ToUtc(requestedEnd);
        if (end <= start)
            throw new BadRequestException("Giờ kết thúc phải sau giờ bắt đầu.");
        if (end - start > MaxSessionLength)
            throw new BadRequestException("Một buổi không được dài quá 12 giờ.");
        var now = DateTime.UtcNow;
        var sameOngoingTime = previous is { IsTimeTbd: false } && previous.StartUtc == start && previous.EndUtc == end && end > now;
        if (start <= now && !sameOngoingTime)
            throw new BadRequestException("Không thể xếp buổi trong quá khứ.");
        var startDay = VietnamTime.DateOf(start);
        if (startDay != VietnamTime.DateOf(end.AddTicks(-1)) || (req.Date.HasValue && req.Date.Value != startDay))
            throw new BadRequestException("Buổi phải bắt đầu và kết thúc trong cùng một ngày.");

        return (start, end, false);
    }

    private async Task<IReadOnlyList<Guid>> ValidateLecturersAsync(ScheduleMilestoneDto milestone, IReadOnlyList<Guid>? requested, CancellationToken ct)
    {
        var lecturerIds = (requested ?? []).Distinct().ToList();
        if (milestone.Kind == "defense")
        {
            // Vì công bằng, Teammy không biết hội đồng bảo vệ là ai.
            if (lecturerIds.Count > 0)
                throw new BadRequestException("Buổi bảo vệ không lưu giảng viên, chỉ lưu ngày, giờ và phòng.");
        }
        else
        {
            if (lecturerIds.Count is 0 or > MaxLecturers)
                throw new BadRequestException($"Buổi review cần từ 1 đến {MaxLecturers} giảng viên.");
            foreach (var id in lecturerIds)
                if (!await mentors.IsActiveMentorAsync(id, ct))
                    throw new BadRequestException("Danh sách có người không phải giảng viên đang hoạt động.");
        }

        return lecturerIds;
    }

    private async Task<ScheduleSessionSavedDto> SaveSessionAsync(ScheduleMilestoneDto milestone, ScheduleSessionModel model, Guid? sessionId, CancellationToken ct)
    {
        var warnings = await CheckConflictsAsync(milestone, model, sessionId, ct);
        if (sessionId is not { } id)
            return new ScheduleSessionSavedDto(await repository.CreateSessionAsync(model, ct), warnings);

        await repository.UpdateSessionAsync(id, model, ct);
        return new ScheduleSessionSavedDto(id, warnings);
    }

    // Gọi trong transaction đã khóa học kỳ. Trùng phòng, nhóm hoặc giảng viên thì chặn; nhóm gặp lại giảng viên thì chỉ cảnh báo.
    private async Task<IReadOnlyList<string>> CheckConflictsAsync(ScheduleMilestoneDto milestone, ScheduleSessionModel model, Guid? excludeId, CancellationToken ct)
    {
        if (!model.IsTimeTbd)
        {
            var slots = await queries.ListOverlappingAsync(milestone.SemesterId, model.StartUtc, model.EndUtc, ct);
            CheckOverlappingSlots(model, slots.Where(s => s.SessionId != excludeId).ToList());
        }

        var groupSlots = (await queries.ListGroupSlotsAsync(milestone.MilestoneId, model.GroupId, ct))
            .Where(s => s.SessionId != excludeId).ToList();
        return CheckGroupSlots(milestone, model, groupSlots);
    }

    private static IReadOnlyList<string> CheckGroupSlots(ScheduleMilestoneDto milestone, ScheduleSessionModel model,
        IReadOnlyList<ScheduleSlotRow> groupSlots)
    {
        if (milestone.Kind == "defense" && groupSlots.Count > 0)
            throw new ConflictException("Nhóm đã có buổi bảo vệ trong mốc này.");

        var met = groupSlots.SelectMany(s => s.LecturerIds).ToHashSet();
        return model.LecturerIds.Any(met.Contains) ? ["Nhóm đã gặp giảng viên này ở buổi review khác trong cùng mốc."] : [];
    }

    private static void CheckOverlappingSlots(ScheduleSessionModel model, IReadOnlyList<ScheduleSlotRow> others)
    {
        if (others.Any(s => string.Equals(s.Room.Trim(), model.Room, StringComparison.OrdinalIgnoreCase)))
            throw new ConflictException($"Phòng {model.Room} đã có buổi khác trong khung giờ này.");
        if (others.Any(s => s.GroupId == model.GroupId))
            throw new ConflictException("Nhóm đã có buổi khác trong khung giờ này.");
        if (others.Any(s => s.LecturerIds.Intersect(model.LecturerIds).Any()))
            throw new ConflictException("Có giảng viên đã ở buổi review khác trong khung giờ này.");
    }

    private static ScheduleMilestoneModel ValidateMilestone(SemesterDetailDto semester, ScheduleMilestoneRequest req)
    {
        var name = req.Name?.Trim();
        if (string.IsNullOrEmpty(name))
            throw new BadRequestException("Vui lòng nhập tên mốc.");
        if (name.Length > MaxNameLength)
            throw new BadRequestException($"Tên mốc không được quá {MaxNameLength} ký tự.");
        var kind = req.Kind?.Trim().ToLowerInvariant();
        if (kind is null || !Kinds.Contains(kind))
            throw new BadRequestException("Loại mốc phải là review hoặc bảo vệ.");
        if (req.SortOrder is < 1 or > MaxSortOrder)
            throw new BadRequestException($"Thứ tự phải từ 1 đến {MaxSortOrder}.");
        var description = req.Description?.Trim();
        if (description?.Length > MaxDescriptionLength)
            throw new BadRequestException($"Mô tả không được quá {MaxDescriptionLength} ký tự.");
        if (req.EndDate < req.StartDate)
            throw new BadRequestException("Ngày kết thúc phải từ ngày bắt đầu trở đi.");
        if (req.StartDate < semester.StartDate || req.EndDate > semester.EndDate)
            throw new BadRequestException("Mốc phải nằm trong thời gian của học kỳ.");

        return new ScheduleMilestoneModel(semester.SemesterId, name, kind, req.SortOrder,
            string.IsNullOrEmpty(description) ? null : description, req.StartDate, req.EndDate);
    }

    private async Task<SemesterDetailDto> RequireSemesterAsync(Guid semesterId, CancellationToken ct)
        => await semesters.GetByIdAsync(semesterId, ct) ?? throw new NotFoundException("Không tìm thấy học kỳ.");

    private async Task<ScheduleMilestoneDto> RequireMilestoneAsync(Guid milestoneId, CancellationToken ct)
        => await queries.GetMilestoneAsync(milestoneId, ct) ?? throw new NotFoundException("Không tìm thấy mốc lịch.");

    private async Task<ScheduleMilestoneDto> LockMilestoneAsync(ScheduleMilestoneDto milestone, CancellationToken ct)
    {
        if (!await semesterLocks.LockAsync(milestone.SemesterId, ct))
            throw new NotFoundException("Không tìm thấy học kỳ.");
        return await RequireMilestoneAsync(milestone.MilestoneId, ct);
    }

    private async Task<ScheduleSessionDto> RequireSessionAsync(Guid sessionId, CancellationToken ct)
        => await queries.GetSessionAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy buổi.");

    // Buổi đã diễn ra được giữ nguyên để làm lịch sử.
    private async Task<ScheduleSessionDto> RequireUpcomingSessionAsync(Guid sessionId, string action, CancellationToken ct)
    {
        var session = await RequireSessionAsync(sessionId, ct);
        if (session.EndUtc <= DateTime.UtcNow)
            throw new ConflictException($"Buổi đã diễn ra, không thể {action}.");
        return session;
    }

    private Task NotifyCreatedAsync(Guid actorId, ScheduleMilestoneDto milestone, ScheduleSessionModel model, Guid sessionId, CancellationToken ct)
        => NotifyAsync(actorId, "SCHEDULE_SESSION_CREATED", model.GroupId, sessionId, $"Lịch {milestone.Name}: {Describe(model)}.", model.LecturerIds, ct);

    private static string Describe(ScheduleSessionModel model) => $"{FormatRange(model.StartUtc, model.EndUtc, model.IsTimeTbd)}, phòng {model.Room}";

    private static string FormatRange(DateTime startUtc, DateTime endUtc, bool isTimeTbd)
    {
        var start = VietnamTime.ToLocal(startUtc);
        return isTimeTbd ? $"ngày {start:dd/MM/yyyy}, chưa công bố giờ" : $"{start:HH:mm}–{VietnamTime.ToLocal(endUtc):HH:mm} ngày {start:dd/MM/yyyy}";
    }

    private static BadRequestException RowError(int row, string message) => new($"Dòng {row}: {message}");

    // Gửi cho thành viên, mentor của nhóm và giảng viên liên quan. Chỉ gọi sau khi đã lưu: lỗi gửi chỉ ghi log.
    private async Task NotifyAsync(Guid actorId, string action, Guid groupId, Guid sessionId, string message,
        IReadOnlyCollection<Guid> lecturerIds, CancellationToken ct, ScheduleSessionDto? previous = null)
    {
        try
        {
            var recipients = (await groupAccess.ListParticipantUserIdsAsync(groupId, ct)).ToHashSet();
            recipients.UnionWith(lecturerIds);
            if (previous is not null)
            {
                recipients.UnionWith(previous.Lecturers.Select(l => l.UserId));
                if (previous.GroupId != groupId)
                    recipients.UnionWith(await groupAccess.ListParticipantUserIdsAsync(previous.GroupId, ct));
            }
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "schedule", action)
            {
                GroupId = groupId,
                EntityId = sessionId,
                Message = message,
                NotifyUserIds = recipients.ToArray()
            }, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không gửi được thông báo {Action} cho buổi {SessionId}.", action, sessionId);
        }
    }
}
