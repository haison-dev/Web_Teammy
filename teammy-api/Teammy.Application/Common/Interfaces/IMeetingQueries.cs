using Teammy.Application.Meetings.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IMeetingQueries
{
    Task<string?> GetUserNameAsync(Guid userId, CancellationToken ct);
    /// <summary>Giờ bắt đầu các khung rảnh của mentor trong [from, to).</summary>
    Task<IReadOnlyList<DateTime>> ListAvailabilityAsync(Guid mentorId, DateTime from, DateTime to, CancellationToken ct);
    /// <summary>Mọi lịch hẹn (mọi trạng thái) của mentor trong [from, to).</summary>
    Task<IReadOnlyList<MeetingDto>> ListMeetingsAsync(Guid mentorId, DateTime from, DateTime to, CancellationToken ct);
    /// <summary>Lịch hẹn còn hiệu lực chưa kết thúc của người dùng: mentor của lịch hoặc thành viên nhóm đặt lịch.</summary>
    Task<IReadOnlyList<MeetingDto>> ListUpcomingAsync(Guid userId, DateTime now, CancellationToken ct);
    Task<MeetingDto?> GetAsync(Guid bookingId, CancellationToken ct);
    Task<bool> HasAvailabilityAsync(Guid mentorId, DateTime startUtc, CancellationToken ct);
    Task<bool> MentorHasActiveMeetingAsync(Guid mentorId, DateTime startUtc, CancellationToken ct);
    Task<bool> HasActiveMeetingInSlotsAsync(Guid mentorId, IReadOnlyCollection<DateTime> starts, CancellationToken ct);
    Task<bool> GroupHasActiveMeetingAsync(Guid groupId, DateTime startUtc, CancellationToken ct);
    /// <summary>Nhóm đang hoạt động của người dùng (thành viên hoặc trưởng nhóm) mà mentor này hướng dẫn.</summary>
    Task<Guid?> GetViewerGroupIdAsync(Guid mentorId, Guid userId, CancellationToken ct);
}
