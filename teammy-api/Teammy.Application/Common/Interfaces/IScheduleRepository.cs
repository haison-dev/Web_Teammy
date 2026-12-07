using Teammy.Application.Schedule.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IScheduleRepository
{
    Task<Guid> CreateMilestoneAsync(ScheduleMilestoneModel model, CancellationToken ct);
    Task UpdateMilestoneAsync(Guid milestoneId, ScheduleMilestoneModel model, CancellationToken ct);
    Task DeleteMilestoneAsync(Guid milestoneId, CancellationToken ct);
    Task<Guid> CreateSessionAsync(ScheduleSessionModel model, CancellationToken ct);
    Task UpdateSessionAsync(Guid sessionId, ScheduleSessionModel model, CancellationToken ct);
    Task DeleteSessionAsync(Guid sessionId, CancellationToken ct);
}
