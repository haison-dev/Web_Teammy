using Teammy.Application.Meetings.Dtos;

namespace Teammy.Application.Meetings.Services;

public interface IMeetingService
{
    Task<MentorWeekDto> GetMentorWeekAsync(Guid mentorId, Guid currentUserId, DateTime weekStart, CancellationToken ct);
    Task<IReadOnlyList<MeetingDto>> ListUpcomingAsync(Guid currentUserId, CancellationToken ct);
    Task SaveAvailabilityAsync(Guid mentorId, SaveAvailabilityRequest req, CancellationToken ct);
    /// <summary>Chép giờ rảnh của tuần nguồn sang các tuần sau; trả số giờ rảnh đã thêm.</summary>
    Task<int> RepeatAvailabilityAsync(Guid mentorId, RepeatAvailabilityRequest req, CancellationToken ct);
    Task<Guid> CreateAsync(Guid groupId, Guid currentUserId, CreateMeetingRequest req, CancellationToken ct);
    Task UpdateAsync(Guid bookingId, Guid currentUserId, UpdateMeetingRequest req, CancellationToken ct);
    Task RescheduleAsync(Guid bookingId, Guid currentUserId, RescheduleMeetingRequest req, CancellationToken ct);
    Task ConfirmAsync(Guid bookingId, Guid mentorId, byte[] rowVersion, CancellationToken ct);
    Task RejectAsync(Guid bookingId, Guid mentorId, byte[] rowVersion, CancellationToken ct);
    Task CancelAsync(Guid bookingId, Guid currentUserId, byte[] rowVersion, CancellationToken ct);
}
