using Teammy.Application.Meetings.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IMeetingRepository
{
    /// <summary>Khóa lịch của một mentor đến khi transaction hiện tại kết thúc.</summary>
    Task LockMentorScheduleAsync(Guid mentorId, CancellationToken ct);

    /// <summary>Thay toàn bộ khung rảnh của mentor trong [from, to) bằng danh sách mới.</summary>
    Task ReplaceAvailabilityAsync(Guid mentorId, DateTime from, DateTime to, IReadOnlyCollection<DateTime> starts, CancellationToken ct);
    /// <summary>Thêm các khung rảnh (đã loại trùng) cho mentor.</summary>
    Task AddAvailabilityAsync(Guid mentorId, IReadOnlyCollection<DateTime> starts, CancellationToken ct);
    Task<Guid> CreateAsync(MeetingCreateModel model, CancellationToken ct);
    Task RescheduleAsync(Guid bookingId, DateTime startUtc, string status, byte[] rowVersion, CancellationToken ct);
    Task UpdateStatusAsync(Guid bookingId, string status, byte[] rowVersion, CancellationToken ct);
    Task UpdateDetailsAsync(Guid bookingId, string topic, string meetingType, string? location, string? meetingLink, byte[] rowVersion, CancellationToken ct);
}
