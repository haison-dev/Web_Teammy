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
    IUserReadOnlyQueries users,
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
        var current = await RequireMilestoneAsync(milestoneId, ct);
        var model = ValidateMilestone(await RequireSemesterAsync(current.SemesterId, ct), req);

        // Khóa học kỳ để không có buổi mới được xếp trong lúc đổi loại hoặc khoảng ngày của mốc.
        await unitOfWork.ExecuteAsync(async () =>
        {
            await semesterLocks.LockAsync(current.SemesterId, ct);
            if (await queries.GetSessionRangeAsync(milestoneId, ct) is var (first, last))
            {
                if (model.Kind != current.Kind)
                    throw new ConflictException("Mốc đã có buổi, không thể đổi loại mốc.");
                if (VietnamTime.DateOf(first) < model.StartDate || VietnamTime.DateOf(last) > model.EndDate)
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
            await semesterLocks.LockAsync(milestone.SemesterId, ct);
            if (await queries.GetSessionRangeAsync(milestoneId, ct) is not null)
                throw new ConflictException("Mốc đã có buổi. Hãy xóa các buổi trước khi xóa mốc.");
            await repository.DeleteMilestoneAsync(milestoneId, ct);
        }, ct);
    }

    public async Task<ScheduleSessionSavedDto> CreateSessionAsync(Guid milestoneId, Guid actorId, ScheduleSessionRequest req, CancellationToken ct)
    {
        var milestone = await RequireMilestoneAsync(milestoneId, ct);
        var model = await ValidateSessionAsync(milestone, req, ct);

        var (id, warnings) = await unitOfWork.ExecuteAsync(async () =>
        {
            await semesterLocks.LockAsync(milestone.SemesterId, ct);
            var found = await CheckConflictsAsync(milestone, model, null, ct);
            return (await repository.CreateSessionAsync(model, ct), found);
        }, ct);

        await NotifyAsync(actorId, "SCHEDULE_SESSION_CREATED", model.GroupId, id, $"Lịch {milestone.Name}: {Describe(model)}.", model.LecturerIds, ct);
        return new ScheduleSessionSavedDto(id, warnings);
    }

    public async Task<ScheduleSessionSavedDto> UpdateSessionAsync(Guid sessionId, Guid actorId, ScheduleSessionRequest req, CancellationToken ct)
    {
        var current = await RequireUpcomingSessionAsync(sessionId, "sửa", ct);
        var milestone = await RequireMilestoneAsync(current.MilestoneId, ct);
        var model = await ValidateSessionAsync(milestone, req, ct);

        var warnings = await unitOfWork.ExecuteAsync(async () =>
        {
            await semesterLocks.LockAsync(milestone.SemesterId, ct);
            var found = await CheckConflictsAsync(milestone, model, sessionId, ct);
            await repository.UpdateSessionAsync(sessionId, model, ct);
            return found;
        }, ct);

        // Báo cả người của buổi cũ: nhóm hoặc giảng viên có thể đã bị đổi sang người khác.
        var oldLecturers = current.Lecturers.Select(l => l.UserId);
        var extra = current.GroupId == model.GroupId ? [] : await groupAccess.ListParticipantUserIdsAsync(current.GroupId, ct);
        await NotifyAsync(actorId, "SCHEDULE_SESSION_UPDATED", model.GroupId, sessionId, $"Lịch {milestone.Name} đã thay đổi: {Describe(model)}.",
            [.. model.LecturerIds, .. oldLecturers, .. extra], ct);
        return new ScheduleSessionSavedDto(sessionId, warnings);
    }

    public async Task DeleteSessionAsync(Guid sessionId, Guid actorId, CancellationToken ct)
    {
        var session = await RequireUpcomingSessionAsync(sessionId, "xóa", ct);
        await repository.DeleteSessionAsync(sessionId, ct);
        await NotifyAsync(actorId, "SCHEDULE_SESSION_DELETED", session.GroupId, sessionId,
            $"Đã hủy buổi {session.MilestoneName} lúc {FormatRange(session.StartUtc, session.EndUtc)}.", session.Lecturers.Select(l => l.UserId).ToList(), ct);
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

        var models = new List<(SpreadsheetRow Row, ScheduleSessionModel Model)>();
        foreach (var row in rows)
        {
            try
            {
                models.Add((row, await ValidateSessionAsync(milestone, await ParseRowAsync(milestone, row, ct), ct)));
            }
            catch (AppException ex)
            {
                throw RowError(row, ex.Message);
            }
        }

        var created = await unitOfWork.ExecuteAsync(async () =>
        {
            await semesterLocks.LockAsync(milestone.SemesterId, ct);
            var result = new List<(Guid Id, ScheduleSessionModel Model)>();
            var warnings = new List<string>();
            foreach (var (row, model) in models)
            {
                try
                {
                    warnings.AddRange((await CheckConflictsAsync(milestone, model, null, ct)).Select(w => $"Dòng {row.Number}: {w}"));
                }
                catch (AppException ex)
                {
                    throw RowError(row, ex.Message);
                }
                result.Add((await repository.CreateSessionAsync(model, ct), model));
            }
            return (Sessions: result, Warnings: warnings);
        }, ct);

        foreach (var (id, model) in created.Sessions)
            await NotifyAsync(actorId, "SCHEDULE_SESSION_CREATED", model.GroupId, id, $"Lịch {milestone.Name}: {Describe(model)}.", model.LecturerIds, ct);
        return new ScheduleImportResultDto(created.Sessions.Count, created.Warnings);
    }

    private async Task<ScheduleSessionRequest> ParseRowAsync(ScheduleMilestoneDto milestone, SpreadsheetRow row, CancellationToken ct)
    {
        var groupId = await queries.GetGroupIdByNameAsync(milestone.SemesterId, row["GroupName"], ct)
            ?? throw new BadRequestException("Không tìm thấy nhóm có tên này trong học kỳ.");
        if (!DateOnly.TryParseExact(row["Date"], DateFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            throw new BadRequestException("Ngày phải có dạng yyyy-MM-dd.");

        var lecturerIds = new List<Guid>();
        foreach (var email in row["LecturerEmails"].Split([';', ','], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            lecturerIds.Add(await users.GetUserIdByEmailAsync(email, ct) ?? throw new BadRequestException($"Không tìm thấy giảng viên có email {email}."));

        return new ScheduleSessionRequest(groupId, VietnamTime.ToUtc(date, ParseTime(row["StartTime"])), VietnamTime.ToUtc(date, ParseTime(row["EndTime"])),
            row["Room"], row["Note"], lecturerIds);
    }

    // Excel có thể lưu giờ dạng phần của ngày (0.375 = 9:00) khi ô được định dạng giờ.
    private static TimeOnly ParseTime(string value)
    {
        if (TimeOnly.TryParseExact(value, TimeFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var time))
            return time;
        if (double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out var fraction) && fraction is >= 0 and < 1)
            return TimeOnly.FromTimeSpan(TimeSpan.FromMinutes(Math.Round(fraction * 24 * 60)));
        throw new BadRequestException("Giờ phải có dạng HH:mm.");
    }

    private async Task<ScheduleSessionModel> ValidateSessionAsync(ScheduleMilestoneDto milestone, ScheduleSessionRequest req, CancellationToken ct)
    {
        var start = UtcTime.ToUtc(req.StartUtc);
        var end = UtcTime.ToUtc(req.EndUtc);
        if (end <= start)
            throw new BadRequestException("Giờ kết thúc phải sau giờ bắt đầu.");
        if (end - start > MaxSessionLength)
            throw new BadRequestException("Một buổi không được dài quá 12 giờ.");
        if (start <= DateTime.UtcNow)
            throw new BadRequestException("Không thể xếp buổi trong quá khứ.");

        var day = VietnamTime.DateOf(start);
        if (day != VietnamTime.DateOf(end.AddTicks(-1)))
            throw new BadRequestException("Buổi phải bắt đầu và kết thúc trong cùng một ngày.");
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

        var lecturerIds = (req.LecturerIds ?? []).Distinct().ToList();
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

        return new ScheduleSessionModel(milestone.MilestoneId, group.Id, start, end, room, string.IsNullOrEmpty(note) ? null : note, lecturerIds);
    }

    // Gọi trong transaction đã khóa học kỳ. Trùng phòng, nhóm hoặc giảng viên thì chặn; nhóm gặp lại giảng viên thì chỉ cảnh báo.
    private async Task<IReadOnlyList<string>> CheckConflictsAsync(ScheduleMilestoneDto milestone, ScheduleSessionModel model, Guid? excludeId, CancellationToken ct)
    {
        var others = (await queries.ListOverlappingAsync(milestone.SemesterId, model.StartUtc, model.EndUtc, ct)).Where(s => s.SessionId != excludeId).ToList();
        if (others.Any(s => string.Equals(s.Room.Trim(), model.Room, StringComparison.OrdinalIgnoreCase)))
            throw new ConflictException($"Phòng {model.Room} đã có buổi khác trong khung giờ này.");
        if (others.Any(s => s.GroupId == model.GroupId))
            throw new ConflictException("Nhóm đã có buổi khác trong khung giờ này.");
        if (others.Any(s => s.LecturerIds.Intersect(model.LecturerIds).Any()))
            throw new ConflictException("Có giảng viên đã ở buổi review khác trong khung giờ này.");

        if (model.LecturerIds.Count == 0)
            return [];
        var met = (await queries.ListGroupSlotsAsync(milestone.MilestoneId, model.GroupId, ct))
            .Where(s => s.SessionId != excludeId).SelectMany(s => s.LecturerIds).ToHashSet();
        return model.LecturerIds.Any(met.Contains) ? ["Nhóm đã gặp giảng viên này ở buổi review khác trong cùng mốc."] : [];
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

    // Buổi đã diễn ra được giữ nguyên để làm lịch sử.
    private async Task<ScheduleSessionDto> RequireUpcomingSessionAsync(Guid sessionId, string action, CancellationToken ct)
    {
        var session = await queries.GetSessionAsync(sessionId, ct) ?? throw new NotFoundException("Không tìm thấy buổi.");
        if (session.EndUtc <= DateTime.UtcNow)
            throw new ConflictException($"Buổi đã diễn ra, không thể {action}.");
        return session;
    }

    private static string Describe(ScheduleSessionModel model) => $"{FormatRange(model.StartUtc, model.EndUtc)}, phòng {model.Room}";

    private static string FormatRange(DateTime startUtc, DateTime endUtc)
        => $"{VietnamTime.ToLocal(startUtc):HH:mm}–{VietnamTime.ToLocal(endUtc):HH:mm} ngày {VietnamTime.ToLocal(startUtc):dd/MM/yyyy}";

    private static BadRequestException RowError(SpreadsheetRow row, string message) => new($"Dòng {row.Number}: {message}");

    // Gửi cho thành viên, mentor của nhóm và giảng viên liên quan. Chỉ gọi sau khi đã lưu: lỗi gửi chỉ ghi log.
    private async Task NotifyAsync(Guid actorId, string action, Guid groupId, Guid sessionId, string message, IReadOnlyCollection<Guid> lecturerIds, CancellationToken ct)
    {
        try
        {
            var recipients = (await groupAccess.ListParticipantUserIdsAsync(groupId, ct)).Concat(lecturerIds).Distinct().ToList();
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "schedule", action)
            {
                GroupId = groupId,
                EntityId = sessionId,
                Message = message,
                NotifyUserIds = recipients
            }, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không gửi được thông báo {Action} cho buổi {SessionId}.", action, sessionId);
        }
    }
}
