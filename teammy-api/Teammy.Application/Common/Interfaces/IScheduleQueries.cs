using Teammy.Application.Schedule.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IScheduleQueries
{
    Task<IReadOnlyList<ScheduleMilestoneDto>> ListMilestonesAsync(Guid semesterId, CancellationToken ct);
    Task<ScheduleMilestoneDto?> GetMilestoneAsync(Guid milestoneId, CancellationToken ct);
    Task<IReadOnlyList<ScheduleSessionDto>> ListSessionsAsync(Guid semesterId, CancellationToken ct);
    /// <summary>Buổi liên quan tới người dùng: thành viên nhóm, mentor của nhóm hoặc giảng viên của buổi review.</summary>
    Task<IReadOnlyList<ScheduleSessionDto>> ListSessionsForUserAsync(Guid semesterId, Guid userId, CancellationToken ct);
    Task<ScheduleSessionDto?> GetSessionAsync(Guid sessionId, CancellationToken ct);
    /// <summary>Các buổi của học kỳ giao với khoảng [from, to).</summary>
    Task<IReadOnlyList<ScheduleSlotRow>> ListOverlappingAsync(Guid semesterId, DateTime from, DateTime to, CancellationToken ct);
    Task<IReadOnlyList<ScheduleSlotRow>> ListGroupSlotsAsync(Guid milestoneId, Guid groupId, CancellationToken ct);
    Task<IReadOnlyList<ScheduleSlotRow>> ListGroupSlotsForImportAsync(Guid milestoneId, Guid[] groupIds, CancellationToken ct);
    /// <summary>Giờ bắt đầu sớm nhất và muộn nhất của các buổi trong mốc; null khi mốc chưa có buổi.</summary>
    Task<(DateTime FirstStartUtc, DateTime LastStartUtc)?> GetSessionRangeAsync(Guid milestoneId, CancellationToken ct);
    Task<bool> HasDeliverablesAsync(Guid milestoneId, CancellationToken ct);
    Task<Dictionary<string, Guid>> GetImportGroupIdsAsync(Guid semesterId, string[] names, CancellationToken ct);
    Task<Dictionary<string, Guid>> GetImportUserIdsAsync(string[] emails, CancellationToken ct);
    /// <summary>Nhóm chưa đóng của học kỳ, để chọn khi xếp buổi.</summary>
    Task<IReadOnlyList<ScheduleGroupOptionDto>> ListGroupOptionsAsync(Guid semesterId, CancellationToken ct);
}
