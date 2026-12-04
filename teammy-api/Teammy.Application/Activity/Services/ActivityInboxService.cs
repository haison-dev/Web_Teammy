using Teammy.Application.Activity.Dtos;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Activity.Services;

public sealed class ActivityInboxService(IActivityInboxRepository inbox) : IActivityInboxService
{
    private const int MaxMarkRead = 50;

    public Task<ActivityInboxPage> ListAsync(Guid userId, CancellationToken ct) => inbox.ListAsync(userId, ct);

    public Task MarkReadAsync(Guid userId, MarkActivityReadRequest request, CancellationToken ct)
    {
        if (request.ActivityIds is not { Count: <= MaxMarkRead } ids)
            throw new BadRequestException($"Chỉ có thể đánh dấu tối đa {MaxMarkRead} thông báo mỗi lần.");
        return inbox.MarkReadAsync(userId, ids, ct);
    }
}
