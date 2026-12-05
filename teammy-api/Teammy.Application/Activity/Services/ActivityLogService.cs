using System.Text.Json;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Application.Activity.Services;

public sealed class ActivityLogService(
    IActivityLogRepository repository,
    IActivityLogNotifier notifier,
    IGroupAccessQueries access,
    IActivityInboxRepository inbox,
    IUnitOfWork unitOfWork) : IActivityLogService
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public async Task<ActivityLogDto> LogAsync(ActivityLogCreateRequest request, CancellationToken ct)
    {
        var metadataJson = request.Metadata is null
            ? null
            : JsonSerializer.Serialize(request.Metadata, SerializerOptions);

        var record = new ActivityLogRecord(
            request.ActorId,
            request.EntityType,
            request.Action,
            request.GroupId,
            request.EntityId,
            request.TargetUserId,
            request.Message,
            metadataJson,
            string.IsNullOrWhiteSpace(request.Status) ? "success" : request.Status,
            request.Platform,
            string.IsNullOrWhiteSpace(request.Severity) ? "info" : request.Severity);

        var recipients = await FindBellRecipientsAsync(request, ct);
        var dto = await unitOfWork.ExecuteAsync(async () =>
        {
            var saved = await repository.InsertAsync(record, ct);
            if (recipients.Count > 0)
                await inbox.AddAsync(saved.ActivityId, recipients, ct);
            return saved;
        }, ct);
        await notifier.NotifyAsync(dto, ct);
        if (recipients.Count > 0)
            await notifier.NotifyUsersAsync(recipients, dto, ct);
        return dto;
    }

    public Task<IReadOnlyList<ActivityLogDto>> GetRecentAsync(ActivityLogListRequest request, CancellationToken ct)
        => repository.ListAsync(request, ct);

    public async Task<IReadOnlyList<ActivityLogDto>> GetGroupFeedAsync(Guid groupId, Guid currentUserId, ActivityLogListRequest request, CancellationToken ct)
    {
        if (!await access.CanViewWorkspaceAsync(groupId, currentUserId, ct))
            throw new Common.Exceptions.ForbiddenException("Bạn không được xem nhật ký của nhóm.");

        var items = await repository.ListAsync(new ActivityLogListRequest
        {
            Limit = request.Limit,
            Before = request.Before,
            GroupId = groupId,
        }, ct);
        // Email của người thực hiện chỉ dành cho quản trị viên.
        return items.Select(item => item with { ActorEmail = null }).ToList();
    }

    private async Task<IReadOnlyCollection<Guid>> FindBellRecipientsAsync(ActivityLogCreateRequest request, CancellationToken ct)
    {
        if (request.NotifyUserIds is { } explicitRecipients)
            return explicitRecipients.Where(id => id != request.ActorId).Distinct().ToArray();
        if (!request.NotifyGroup || request.GroupId is not Guid groupId)
            return [];
        var participants = await access.ListParticipantUserIdsAsync(groupId, ct);
        return participants.Where(id => id != request.ActorId).Distinct().ToArray();
    }
}
