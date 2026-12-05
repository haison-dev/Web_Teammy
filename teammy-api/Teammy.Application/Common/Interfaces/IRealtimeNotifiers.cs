using Microsoft.Extensions.Logging;

namespace Teammy.Application.Common.Interfaces;

/// <summary>Một thay đổi trong workspace của nhóm. Chỉ mang id để client tự tải lại dữ liệu qua API (đã kiểm tra quyền).</summary>
public sealed record WorkspaceChangeDto(Guid GroupId, string Entity, string Action, Guid? EntityId, Guid ActorId, DateTime At);

/// <summary>Báo cho mọi người đang mở workspace của nhóm biết bảng, backlog hoặc cột mốc vừa đổi.</summary>
public interface IWorkspaceNotifier
{
    Task NotifyChangedAsync(WorkspaceChangeDto change, CancellationToken ct);
}

/// <summary>Một thay đổi ở diễn đàn (bài tuyển thành viên hoặc bài hồ sơ).</summary>
public sealed record ForumChangeDto(string Kind, Guid PostId, string Action, Guid ActorId);

/// <summary>Báo cho mọi người đang mở diễn đàn biết danh sách bài đăng đã đổi.</summary>
public interface IForumNotifier
{
    Task NotifyChangedAsync(ForumChangeDto change, CancellationToken ct);
}

public static class RealtimeNotifierExtensions
{
    /// <summary>Gửi cập nhật diễn đàn; dữ liệu đã lưu xong nên lỗi realtime chỉ ghi log, không làm hỏng thao tác.</summary>
    public static async Task TryNotifyAsync(this IForumNotifier notifier, ForumChangeDto change,
        ILogger logger, CancellationToken ct)
    {
        try
        {
            await notifier.NotifyChangedAsync(change, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không gửi được cập nhật realtime của diễn đàn ({Kind} {Action}).", change.Kind, change.Action);
        }
    }
}
