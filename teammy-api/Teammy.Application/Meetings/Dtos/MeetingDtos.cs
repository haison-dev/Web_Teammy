namespace Teammy.Application.Meetings.Dtos;

public sealed record SaveAvailabilityRequest(DateTime WeekStart, IReadOnlyList<DateTime>? Slots);

public sealed record RepeatAvailabilityRequest(DateTime WeekStart, int Weeks);

public sealed record RescheduleMeetingRequest(DateTime StartUtc, byte[] RowVersion);

public sealed record MeetingVersionRequest(byte[] RowVersion);

public sealed record CreateMeetingRequest(Guid MentorId, DateTime StartUtc, string? Topic, string? MeetingType, string? Location, string? MeetingLink);

public sealed record UpdateMeetingRequest(string? Topic, string? MeetingType, string? Location, string? MeetingLink, byte[] RowVersion);

/// <summary>State: free (còn trống), booked (nhóm khác đã đặt hoặc đã kín), mine (lịch của chính nhóm người xem).</summary>
public sealed record MeetingSlotDto(DateTime StartUtc, DateTime EndUtc, string State);

public sealed record MeetingDto(
    Guid BookingId,
    Guid GroupId,
    string? GroupName,
    Guid MentorId,
    string? MentorName,
    DateTime StartUtc,
    DateTime EndUtc,
    string Topic,
    string Status,
    string MeetingType,
    string? Location,
    string? MeetingLink,
    byte[] RowVersion);

/// <summary>Lịch một tuần của mentor. ViewerRole: mentor, group hoặc observer; nhóm khác chỉ hiện "đã kín", không lộ nội dung.</summary>
public sealed record MentorWeekDto(
    Guid MentorId,
    string? MentorName,
    DateTime WeekStart,
    DateTime WeekEnd,
    string ViewerRole,
    Guid? ViewerGroupId,
    IReadOnlyList<MeetingSlotDto> Slots,
    IReadOnlyList<MeetingDto> Meetings);

public sealed record MeetingCreateModel(Guid GroupId, Guid MentorId, DateTime StartUtc, string Topic, string MeetingType, string? Location, string? MeetingLink);
