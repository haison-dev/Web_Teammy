namespace Teammy.Application.Common.Interfaces;

public interface IPermissionsNotifier
{
    /// <summary>Báo mọi phiên đang mở tải lại quyền hạn.</summary>
    Task PermissionsChangedAsync(CancellationToken ct);
}
