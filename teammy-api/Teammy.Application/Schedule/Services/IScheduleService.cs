using Teammy.Application.Schedule.Dtos;

namespace Teammy.Application.Schedule.Services;

public interface IScheduleService
{
    /// <summary>Toàn bộ lịch của học kỳ, dành cho người quản lý lịch.</summary>
    Task<ScheduleDto> GetSemesterScheduleAsync(Guid semesterId, CancellationToken ct);
    /// <summary>Các mốc của học kỳ (mặc định học kỳ đang chạy) và các buổi liên quan tới người dùng.</summary>
    Task<ScheduleDto> GetMyScheduleAsync(Guid userId, Guid? semesterId, CancellationToken ct);
    Task<IReadOnlyList<ScheduleGroupOptionDto>> ListGroupOptionsAsync(Guid semesterId, CancellationToken ct);
    Task<Guid> CreateMilestoneAsync(Guid semesterId, ScheduleMilestoneRequest req, CancellationToken ct);
    Task UpdateMilestoneAsync(Guid milestoneId, ScheduleMilestoneRequest req, CancellationToken ct);
    Task DeleteMilestoneAsync(Guid milestoneId, CancellationToken ct);
    Task<ScheduleSessionSavedDto> CreateSessionAsync(Guid milestoneId, Guid actorId, ScheduleSessionRequest req, CancellationToken ct);
    Task<ScheduleSessionSavedDto> UpdateSessionAsync(Guid sessionId, Guid actorId, ScheduleSessionRequest req, CancellationToken ct);
    Task DeleteSessionAsync(Guid sessionId, Guid actorId, CancellationToken ct);
    byte[] SessionTemplate();
    Task<ScheduleImportResultDto> ImportSessionsAsync(Guid milestoneId, Guid actorId, Stream content, CancellationToken ct);
}
