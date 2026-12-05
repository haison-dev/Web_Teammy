using Teammy.Application.Meetings.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IMeetingRepository
{
    /// <summary>Thay toàn bộ khung rảnh của mentor trong [from, to) bằng danh sách mới.</summary>
    Task ReplaceAvailabilityAsync(Guid mentorId, DateTime from, DateTime to, IReadOnlyCollection<DateTime> starts, CancellationToken ct);
    Task<Guid> CreateAsync(MeetingCreateModel model, CancellationToken ct);
    Task UpdateStatusAsync(Guid bookingId, string status, CancellationToken ct);
    Task UpdateDetailsAsync(Guid bookingId, string topic, string meetingType, string? location, string? meetingLink, CancellationToken ct);
}
