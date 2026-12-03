using Teammy.Application.Activity.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IActivityLogNotifier
{
    /// <summary>Đẩy nhật ký mới tới luồng của quản trị viên và tới nhóm liên quan.</summary>
    Task NotifyAsync(ActivityLogDto dto, CancellationToken ct);
    /// <summary>Đẩy hoạt động của nhóm lên chuông của từng người nhận.</summary>
    Task NotifyUsersAsync(IReadOnlyCollection<Guid> userIds, ActivityLogDto dto, CancellationToken ct);
}
