using Teammy.Application.Activity.Dtos;

namespace Teammy.Application.Common.Interfaces;

/// <summary>Hộp hoạt động của từng người: mục nhật ký được đẩy lên chuông và trạng thái đã đọc.</summary>
public interface IActivityInboxRepository
{
    Task AddAsync(Guid activityId, IReadOnlyCollection<Guid> userIds, CancellationToken ct);
    Task<ActivityInboxPage> ListAsync(Guid userId, CancellationToken ct);
    Task MarkReadAsync(Guid userId, IReadOnlyCollection<Guid> activityIds, CancellationToken ct);
}
