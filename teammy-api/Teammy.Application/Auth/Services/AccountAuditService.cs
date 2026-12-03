using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;

namespace Teammy.Application.Auth.Services;

public sealed class AccountAuditService(IActivityLogService activity, ILogger<AccountAuditService> logger) : IAccountAuditService
{
    public async Task RecordAsync(Guid actorId, string action, string message, CancellationToken ct, Guid? targetUserId = null)
    {
        try
        {
            await activity.LogAsync(new ActivityLogCreateRequest(actorId, "user", action)
            {
                EntityId = targetUserId,
                TargetUserId = targetUserId,
                Message = message
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không ghi được nhật ký tài khoản cho thao tác {Action}.", action);
        }
    }
}
