using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Meetings.Dtos;

namespace Teammy.Application.Meetings.Services;

public sealed class MeetingService(
    IMeetingQueries queries,
    IMeetingRepository repository,
    IMentorQueries mentors,
    IGroupReadOnlyQueries groupQueries,
    IGroupAccessQueries groupAccess,
    IActivityLogService activityLog,
    IUnitOfWork unitOfWork) : IMeetingService
{
    private const int MaxTopicLength = 200;
    private const int MaxLocationLength = 200;
    private const int MaxLinkLength = 500;
    private const int MaxSlotsPerWeek = 7 * 24;
    private const int MaxRepeatWeeks = 12;

    private static readonly string[] MeetingTypes = ["in_person", "online"];

    private static bool IsActive(string status) => status is "pending" or "confirmed";

    public async Task<MentorWeekDto> GetMentorWeekAsync(Guid mentorId, Guid currentUserId, DateTime weekStart, CancellationToken ct)
    {
        if (!await mentors.IsActiveMentorAsync(mentorId, ct))
            throw new NotFoundException("Không tìm thấy mentor.");

        var from = UtcTime.ToUtc(weekStart);
        var to = from.AddDays(7);
        var viewerGroupId = mentorId == currentUserId ? null : await queries.GetViewerGroupIdAsync(mentorId, currentUserId, ct);

        var role = mentorId == currentUserId ? "mentor"
            : viewerGroupId is not null ? "group"
            : await groupAccess.CanMonitorAllGroupsAsync(currentUserId, ct) ? "observer"
            : throw new ForbiddenException("Bạn chỉ xem được lịch của mentor đang hướng dẫn nhóm của mình.");

        var starts = await queries.ListAvailabilityAsync(mentorId, from, to, ct);
        var meetings = await queries.ListMeetingsAsync(mentorId, from, to, ct);
        var active = meetings.Where(m => IsActive(m.Status)).ToDictionary(m => m.StartUtc);

        var slots = starts.Select(start => new MeetingSlotDto(start, start.AddHours(1),
            !active.TryGetValue(start, out var meeting) ? "free" : meeting.GroupId == viewerGroupId ? "mine" : "booked")).ToList();

        // Nhóm chỉ thấy chi tiết lịch của chính mình; nhóm khác chỉ hiện "đã kín" ở slots.
        var visible = role == "group" ? meetings.Where(m => m.GroupId == viewerGroupId).ToList() : meetings.Where(m => IsActive(m.Status)).ToList();
        return new MentorWeekDto(mentorId, await queries.GetUserNameAsync(mentorId, ct), from, to, role, viewerGroupId, slots, visible);
    }

    public Task<IReadOnlyList<MeetingDto>> ListUpcomingAsync(Guid currentUserId, CancellationToken ct)
        => queries.ListUpcomingAsync(currentUserId, DateTime.UtcNow, ct);

    public async Task SaveAvailabilityAsync(Guid mentorId, SaveAvailabilityRequest req, CancellationToken ct)
    {
        var from = UtcTime.ToUtc(req.WeekStart);
        var to = from.AddDays(7);
        var slots = (req.Slots ?? []).Select(UtcTime.ToUtc).Distinct().ToList();

        if (slots.Count > MaxSlotsPerWeek)
            throw new BadRequestException("Số khung giờ rảnh vượt quá giới hạn của một tuần.");
        if (slots.Any(s => s < from || s >= to || s != s.Date.AddHours(s.Hour)))
            throw new BadRequestException("Giờ rảnh phải nằm trong tuần đã chọn và bắt đầu đúng giờ tròn.");

        await unitOfWork.ExecuteAsync(async () =>
        {
            await repository.LockMentorScheduleAsync(mentorId, ct);
            var existing = (await queries.ListAvailabilityAsync(mentorId, from, to, ct)).ToHashSet();
            var now = DateTime.UtcNow;
            if (slots.Any(s => !existing.Contains(s) && s <= now))
                throw new BadRequestException("Không thể thêm giờ rảnh trong quá khứ.");

            var removed = existing.Except(slots).ToArray();
            if (removed.Length > 0 && await queries.HasActiveMeetingInSlotsAsync(mentorId, removed, ct))
                throw new ConflictException("Không thể bỏ giờ rảnh đã có lịch hẹn. Hãy hủy lịch hẹn trước.");

            await repository.ReplaceAvailabilityAsync(mentorId, from, to, slots, ct);
        }, ct);
    }

    public async Task<Guid> CreateAsync(Guid groupId, Guid currentUserId, CreateMeetingRequest req, CancellationToken ct)
    {
        var (topic, type, location, link) = ValidateDetails(req.Topic, req.MeetingType, req.Location, req.MeetingLink);
        var start = UtcTime.ToUtc(req.StartUtc);
        if (start <= DateTime.UtcNow)
            throw new BadRequestException("Không thể đặt lịch trong quá khứ.");

        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (group.Status == "closed")
            throw new ConflictException("Nhóm đã đóng, không thể đặt lịch hẹn.");
        if (!await groupAccess.IsLeaderAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm mới được đặt lịch hẹn.");
        if (!await groupAccess.IsMentorAsync(groupId, req.MentorId, ct))
            throw new ForbiddenException("Chỉ được đặt lịch với mentor đang hướng dẫn nhóm.");

        var id = await unitOfWork.ExecuteAsync(async () =>
        {
            await repository.LockMentorScheduleAsync(req.MentorId, ct);
            if (!await queries.HasAvailabilityAsync(req.MentorId, start, ct))
                throw new ConflictException("Mentor không nhận lịch hẹn ở khung giờ này.");
            if (await queries.MentorHasActiveMeetingAsync(req.MentorId, start, ct))
                throw new ConflictException("Khung giờ vừa được đặt, vui lòng chọn khung giờ khác.");
            if (await queries.GroupHasActiveMeetingAsync(groupId, start, ct))
                throw new ConflictException("Nhóm đã có lịch hẹn khác ở khung giờ này.");

            return await repository.CreateAsync(new MeetingCreateModel(groupId, req.MentorId, start, topic, type, location, link), ct);
        }, ct);
        await Notify(currentUserId, "MEETING_REQUESTED", groupId, id, $"đã gửi yêu cầu đặt lịch hẹn: {topic}.", [req.MentorId], ct);
        return id;
    }

    public async Task UpdateAsync(Guid bookingId, Guid currentUserId, UpdateMeetingRequest req, CancellationToken ct)
    {
        var meeting = await GetActiveAsync(bookingId, ct);
        await EnsureParticipantAsync(meeting, currentUserId, ct);
        EnsureCurrentVersion(meeting, req.RowVersion);
        var (topic, type, location, link) = ValidateDetails(req.Topic, req.MeetingType, req.Location, req.MeetingLink);
        await repository.UpdateDetailsAsync(bookingId, topic, type, location, link, meeting.RowVersion, ct);
        await Notify(currentUserId, "MEETING_UPDATED", meeting.GroupId, bookingId, $"đã cập nhật thông tin lịch hẹn: {topic}.", OtherSide(meeting, currentUserId), ct);
    }

    public async Task ConfirmAsync(Guid bookingId, Guid mentorId, byte[] rowVersion, CancellationToken ct)
    {
        var meeting = await GetPendingForMentorAsync(bookingId, mentorId, ct);
        EnsureCurrentVersion(meeting, rowVersion);
        if (meeting.StartUtc <= DateTime.UtcNow)
            throw new ConflictException("Lịch hẹn đã quá giờ, không thể xác nhận.");
        await SetStatusAsync(meeting, "confirmed", ct);
        await Notify(mentorId, "MEETING_CONFIRMED", meeting.GroupId, bookingId, $"đã xác nhận lịch hẹn: {meeting.Topic}.", null, ct);
    }

    public async Task RejectAsync(Guid bookingId, Guid mentorId, byte[] rowVersion, CancellationToken ct)
    {
        var meeting = await GetPendingForMentorAsync(bookingId, mentorId, ct);
        EnsureCurrentVersion(meeting, rowVersion);
        await SetStatusAsync(meeting, "rejected", ct);
        await Notify(mentorId, "MEETING_REJECTED", meeting.GroupId, bookingId, $"đã từ chối lịch hẹn: {meeting.Topic}.", null, ct);
    }

    public async Task CancelAsync(Guid bookingId, Guid currentUserId, byte[] rowVersion, CancellationToken ct)
    {
        var meeting = await GetActiveAsync(bookingId, ct);
        await EnsureParticipantAsync(meeting, currentUserId, ct);
        EnsureCurrentVersion(meeting, rowVersion);
        await SetStatusAsync(meeting, "cancelled", ct);
        await Notify(currentUserId, "MEETING_CANCELLED", meeting.GroupId, bookingId, $"đã hủy lịch hẹn: {meeting.Topic}.", OtherSide(meeting, currentUserId), ct);
    }

    public async Task<int> RepeatAvailabilityAsync(Guid mentorId, RepeatAvailabilityRequest req, CancellationToken ct)
    {
        if (req.Weeks < 1 || req.Weeks > MaxRepeatWeeks)
            throw new BadRequestException($"Số tuần lặp lại phải từ 1 đến {MaxRepeatWeeks}.");

        var from = UtcTime.ToUtc(req.WeekStart);
        return await unitOfWork.ExecuteAsync(async () =>
        {
            await repository.LockMentorScheduleAsync(mentorId, ct);
            var source = await queries.ListAvailabilityAsync(mentorId, from, from.AddDays(7), ct);
            if (source.Count == 0)
                throw new BadRequestException("Tuần nguồn chưa có giờ rảnh nào để lặp lại. Hãy lưu giờ rảnh của tuần đó trước.");

            // Chỉ thêm giờ còn ở tương lai và chưa có; giờ rảnh đã đặt ở các tuần sau được giữ nguyên.
            var existing = (await queries.ListAvailabilityAsync(mentorId, from.AddDays(7), from.AddDays(7 * (req.Weeks + 1)), ct)).ToHashSet();
            var now = DateTime.UtcNow;
            var toAdd = Enumerable.Range(1, req.Weeks)
                .SelectMany(week => source.Select(start => start.AddDays(7 * week)))
                .Where(start => start > now && !existing.Contains(start))
                .ToList();

            if (toAdd.Count > 0)
                await repository.AddAvailabilityAsync(mentorId, toAdd, ct);
            return toAdd.Count;
        }, ct);
    }

    public async Task RescheduleAsync(Guid bookingId, Guid currentUserId, RescheduleMeetingRequest req, CancellationToken ct)
    {
        var meeting = await GetActiveAsync(bookingId, ct);
        await EnsureParticipantAsync(meeting, currentUserId, ct);
        EnsureCurrentVersion(meeting, req.RowVersion);

        var start = UtcTime.ToUtc(req.StartUtc);
        if (start <= DateTime.UtcNow)
            throw new BadRequestException("Không thể dời lịch về quá khứ.");
        if (start == meeting.StartUtc)
            throw new BadRequestException("Giờ mới trùng với giờ hiện tại của lịch hẹn.");
        await unitOfWork.ExecuteAsync(async () =>
        {
            await repository.LockMentorScheduleAsync(meeting.MentorId, ct);
            if (!await queries.HasAvailabilityAsync(meeting.MentorId, start, ct))
                throw new ConflictException("Mentor không nhận lịch hẹn ở khung giờ này.");
            if (await queries.MentorHasActiveMeetingAsync(meeting.MentorId, start, ct))
                throw new ConflictException("Khung giờ đã có lịch hẹn khác, vui lòng chọn khung giờ khác.");
            if (await queries.GroupHasActiveMeetingAsync(meeting.GroupId, start, ct))
                throw new ConflictException("Nhóm đã có lịch hẹn khác ở khung giờ này.");

            // Mentor tự chọn giờ mới nên coi như đã đồng ý; nhóm dời lịch thì mentor phải xác nhận lại.
            var byMentor = currentUserId == meeting.MentorId;
            await repository.RescheduleAsync(bookingId, start, byMentor ? "confirmed" : "pending", meeting.RowVersion, ct);
        }, ct);
        await Notify(currentUserId, "MEETING_RESCHEDULED", meeting.GroupId, bookingId, $"đã dời lịch hẹn: {meeting.Topic}.", OtherSide(meeting, currentUserId), ct);
    }

    private Task SetStatusAsync(MeetingDto meeting, string status, CancellationToken ct)
        => unitOfWork.ExecuteAsync(async () =>
        {
            await repository.LockMentorScheduleAsync(meeting.MentorId, ct);
            await repository.UpdateStatusAsync(meeting.BookingId, status, meeting.RowVersion, ct);
        }, ct);

    private static void EnsureCurrentVersion(MeetingDto meeting, byte[] rowVersion)
    {
        if (rowVersion is not { Length: 8 })
            throw new BadRequestException("Phiên bản lịch hẹn không hợp lệ.");
        if (!meeting.RowVersion.AsSpan().SequenceEqual(rowVersion))
            throw new ConflictException("Lịch hẹn đã thay đổi. Vui lòng tải lại.");
    }

    private async Task<MeetingDto> GetActiveAsync(Guid bookingId, CancellationToken ct)
    {
        var meeting = await queries.GetAsync(bookingId, ct) ?? throw new NotFoundException("Không tìm thấy lịch hẹn.");
        if (!IsActive(meeting.Status))
            throw new ConflictException("Lịch hẹn đã kết thúc hoặc bị hủy.");
        if (meeting.EndUtc <= DateTime.UtcNow)
            throw new ConflictException("Lịch hẹn đã diễn ra, không thể thay đổi.");
        return meeting;
    }

    private async Task<MeetingDto> GetPendingForMentorAsync(Guid bookingId, Guid mentorId, CancellationToken ct)
    {
        var meeting = await queries.GetAsync(bookingId, ct) ?? throw new NotFoundException("Không tìm thấy lịch hẹn.");
        if (meeting.MentorId != mentorId)
            throw new ForbiddenException("Chỉ mentor của lịch hẹn mới được thực hiện.");
        if (meeting.Status != "pending")
            throw new ConflictException("Lịch hẹn không còn ở trạng thái chờ xác nhận.");
        return meeting;
    }

    // Mentor của lịch hoặc trưởng nhóm đã đặt lịch mới được sửa hoặc hủy.
    private async Task EnsureParticipantAsync(MeetingDto meeting, Guid userId, CancellationToken ct)
    {
        if (meeting.MentorId != userId && !await groupAccess.IsLeaderAsync(meeting.GroupId, userId, ct))
            throw new ForbiddenException("Chỉ mentor hoặc trưởng nhóm mới được thực hiện.");
    }

    // null nghĩa là báo cho cả nhóm (mentor là người thực hiện).
    private static IReadOnlyCollection<Guid>? OtherSide(MeetingDto meeting, Guid actorId)
        => actorId == meeting.MentorId ? null : [meeting.MentorId];

    private Task Notify(Guid actorId, string action, Guid groupId, Guid bookingId, string message, IReadOnlyCollection<Guid>? userIds, CancellationToken ct)
        => activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "meeting", action)
        {
            GroupId = groupId,
            EntityId = bookingId,
            Message = message,
            NotifyUserIds = userIds,
            NotifyGroup = userIds is null
        }, ct);

    private static (string Topic, string Type, string? Location, string? Link) ValidateDetails(string? topic, string? type, string? location, string? link)
    {
        topic = topic?.Trim();
        if (string.IsNullOrEmpty(topic))
            throw new BadRequestException("Vui lòng nhập chủ đề buổi họp.");
        if (topic.Length > MaxTopicLength)
            throw new BadRequestException($"Chủ đề không được quá {MaxTopicLength} ký tự.");

        type = type?.Trim().ToLowerInvariant();
        if (type is null || !MeetingTypes.Contains(type))
            throw new BadRequestException("Hình thức họp phải là trực tiếp hoặc trực tuyến.");

        location = location?.Trim();
        link = link?.Trim();
        if (type == "in_person")
        {
            if (string.IsNullOrEmpty(location))
                throw new BadRequestException("Vui lòng nhập địa điểm họp.");
            if (location.Length > MaxLocationLength)
                throw new BadRequestException($"Địa điểm không được quá {MaxLocationLength} ký tự.");
            return (topic, type, location, null);
        }

        if (string.IsNullOrEmpty(link) || !link.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("Link họp phải bắt đầu bằng https://.");
        if (link.Length > MaxLinkLength)
            throw new BadRequestException($"Link họp không được quá {MaxLinkLength} ký tự.");
        return (topic, type, null, link);
    }
}
