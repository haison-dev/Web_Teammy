using Microsoft.AspNetCore.SignalR;
using Teammy.Application.Common.Exceptions;

namespace Teammy.Api.Hubs;

/// <summary>
/// Chuyển lỗi nghiệp vụ thành <see cref="HubException"/> để client SignalR nhận được thông báo.
/// Lỗi khác giữ nguyên; SignalR chỉ trả thông báo chung cho client.
/// </summary>
public sealed class AppExceptionHubFilter : IHubFilter
{
    public async ValueTask<object?> InvokeMethodAsync(
        HubInvocationContext invocationContext,
        Func<HubInvocationContext, ValueTask<object?>> next)
    {
        try
        {
            return await next(invocationContext);
        }
        catch (AppException ex)
        {
            throw new HubException(ex.Message);
        }
    }
}
