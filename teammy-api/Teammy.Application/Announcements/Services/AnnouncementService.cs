using Teammy.Application.Common.Exceptions;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Authorization.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Domain.Authorization;

namespace Teammy.Application.Announcements.Services;

public sealed class AnnouncementService(
    IAnnouncementRepository repository,
    IAnnouncementReadOnlyQueries readQueries,
    IAnnouncementRecipientQueries recipientQueries,
    ISemesterReadOnlyQueries semesterQueries,
    IUserReadOnlyQueries userQueries,
    IGroupAccessQueries groupAccess,
    IAnnouncementNotifier notifier,
    IPermissionService permissions
) : IAnnouncementService
{
    private const int MaxPreviewPageSize = 200;

    public Task<IReadOnlyList<AnnouncementDto>> ListAsync(Guid currentUserId, AnnouncementFilter filter, CancellationToken ct)
        => readQueries.ListForUserAsync(currentUserId, filter, ct);

    public async Task<AnnouncementDto> GetAsync(Guid announcementId, Guid currentUserId, CancellationToken ct)
        => await readQueries.GetForUserAsync(announcementId, currentUserId, ct)
           ?? throw new NotFoundException("Không tìm thấy thông báo.");

    public async Task<AnnouncementDto> CreateAsync(Guid currentUserId, CreateAnnouncementRequest request, CancellationToken ct)
    {
        var normalizedScope = NormalizeScope(request.Scope);
        ValidateRequest(normalizedScope, request);
        await EnsureSenderCanTargetAsync(currentUserId, normalizedScope, request.TargetGroupIds, ct);

        if (request.SemesterId.HasValue)
        {
            var semester = await semesterQueries.GetByIdAsync(request.SemesterId.Value, ct);
            if (semester is null)
                throw new BadRequestException("Không tìm thấy học kỳ (SemesterId).");
        }

        var targetGroupIds = request.TargetGroupIds;
        var targetUserIds = request.TargetUserIds;
        if (request.SemesterId.HasValue)
        {
            if (normalizedScope is AnnouncementScopes.GroupsUnderstaffed or AnnouncementScopes.GroupsWithoutTopic
                && (targetGroupIds is null || targetGroupIds.Count == 0))
            {
                targetGroupIds = await recipientQueries.ResolveTargetGroupIdsAsync(
                    normalizedScope,
                    request.SemesterId.Value,
                    request.TargetGroupIds,
                    ct);
            }

            if (normalizedScope == AnnouncementScopes.StudentsWithoutGroup
                && (targetUserIds is null || targetUserIds.Count == 0))
            {
                targetUserIds = await recipientQueries.ResolveTargetUserIdsAsync(
                    normalizedScope,
                    request.SemesterId.Value,
                    request.TargetUserIds,
                    ct);
            }
        }

        var publishAt = UtcTime.ToUtc(request.PublishAt ?? DateTime.UtcNow);
        var expireAt = UtcTime.ToUtc(request.ExpireAt);
        if (expireAt.HasValue && expireAt.Value <= publishAt)
            throw new BadRequestException("ExpireAt phải sau PublishAt.");

        var title = (request.Title ?? string.Empty).Trim();
        var content = (request.Content ?? string.Empty).Trim();

        var command = new CreateAnnouncementCommand(
            currentUserId,
            request.SemesterId,
            normalizedScope,
            title,
            content,
            NormalizeRole(request.TargetRole),
            targetGroupIds,
            targetUserIds,
            publishAt,
            expireAt,
            request.Pinned
        );

        var recipients = await recipientQueries.ResolveRecipientsAsync(
            command.Scope, command.SemesterId, command.TargetRole, null, targetGroupIds, targetUserIds, ct, request.MajorId);
        if (normalizedScope == AnnouncementScopes.Students)
        {
            if (recipients.Count == 0)
                throw new BadRequestException("Không có sinh viên phù hợp để nhận thông báo.");

            var recipientIds = recipients.Select(recipient => recipient.UserId).ToArray();
            if (targetUserIds is not null && !targetUserIds.ToHashSet().SetEquals(recipientIds))
                throw new BadRequestException("Có sinh viên không còn thuộc phạm vi gửi. Vui lòng tải lại danh sách người nhận.");

            command = command with { TargetUserIds = recipientIds };
        }

        var created = await repository.CreateAsync(command, ct);

        if (recipients.Count > 0)
        {
            await notifier.NotifyCreatedAsync(created, recipients, ct);
        }

        return created;
    }

    public async Task<AnnouncementRecipientPreviewDto> PreviewRecipientsAsync(Guid currentUserId, AnnouncementRecipientPreviewRequest request, CancellationToken ct)
    {
        var scope = NormalizeScope(request.Scope);
        ValidateScopeFilters(scope, request.SemesterId, request.TargetRole, request.TargetGroupIds, request.TargetUserIds, request.MajorId);
        await EnsureSenderCanTargetAsync(currentUserId, scope, request.TargetGroupIds, ct);
        var normalizedRole = NormalizeRole(request.TargetRole);
        var (page, pageSize) = NormalizePagination(request.Page, request.PageSize);

        var recipients = await recipientQueries.ListRecipientsAsync(
            scope,
            request.SemesterId,
            normalizedRole,
            null,
            request.TargetGroupIds,
            request.TargetUserIds,
            page,
            pageSize,
            ct,
            request.MajorId);
        return new AnnouncementRecipientPreviewDto(scope, request.SemesterId, normalizedRole, request.TargetGroupIds, request.TargetUserIds, recipients);
    }

    // Phạm vi gửi phụ thuộc quyền của vai trò. Quyền "nhóm mình hướng dẫn" vẫn phải là mentor của từng nhóm.
    private async Task EnsureSenderCanTargetAsync(Guid currentUserId, string scope, IReadOnlyList<Guid>? targetGroupIds, CancellationToken ct)
    {
        var sender = await userQueries.GetCurrentUserAsync(currentUserId, ct)
            ?? throw new UnauthenticatedException("Phiên đăng nhập không hợp lệ.");
        var granted = await permissions.GetForRoleAsync(sender.Role, ct);

        if (granted.Contains(Permissions.Announcements.AnyScope))
            return;
        if (scope == AnnouncementScopes.Global && granted.Contains(Permissions.Announcements.Global))
            return;
        if (!granted.Contains(Permissions.Announcements.OwnGroups))
            throw new ForbiddenException("Bạn không có quyền gửi thông báo theo phạm vi này.");

        if (scope != AnnouncementScopes.Group || targetGroupIds is not { Count: > 0 })
            throw new ForbiddenException("Bạn chỉ được gửi thông báo cho nhóm mình hướng dẫn (phạm vi group).");

        foreach (var groupId in targetGroupIds.Distinct())
        {
            if (!await groupAccess.IsMentorAsync(groupId, currentUserId, ct))
                throw new ForbiddenException("Bạn chỉ được gửi thông báo cho nhóm mình hướng dẫn.");
        }
    }

    private static string NormalizeScope(string scope)
    {
        if (!AnnouncementScopes.IsValid(scope))
            throw new BadRequestException("Phạm vi (scope) không hợp lệ.");
        return scope.Trim().ToLowerInvariant();
    }

    private static string? NormalizeRole(string? role)
    {
        if (string.IsNullOrWhiteSpace(role))
            return null;
        var normalized = role.Trim().ToLowerInvariant();
        if (!AnnouncementRoles.IsValid(normalized))
            throw new BadRequestException("Vai trò nhận thông báo (TargetRole) không hợp lệ.");
        return normalized;
    }

    private static void ValidateRequest(string scope, CreateAnnouncementRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            throw new BadRequestException("Vui lòng nhập tiêu đề.");
        if (string.IsNullOrWhiteSpace(request.Content))
            throw new BadRequestException("Vui lòng nhập nội dung.");

        ValidateScopeFilters(scope, request.SemesterId, request.TargetRole, request.TargetGroupIds, request.TargetUserIds, request.MajorId);
        if (scope == AnnouncementScopes.Students)
        {
            if (request.SendToAllStudents == (request.TargetUserIds is { Count: > 0 }))
                throw new BadRequestException("Vui lòng chọn gửi cho tất cả hoặc chọn từng sinh viên.");
        }
        else if (request.SendToAllStudents)
        {
            throw new BadRequestException("Chỉ có thông báo chung cho sinh viên mới dùng tùy chọn gửi cho tất cả.");
        }
    }

    private static void ValidateScopeFilters(
        string scope,
        Guid? semesterId,
        string? targetRole,
        IReadOnlyList<Guid>? targetGroupIds,
        IReadOnlyList<Guid>? targetUserIds,
        Guid? majorId)
    {
        if (targetGroupIds is { Count: 0 })
            throw new BadRequestException("TargetGroupIds phải để trống hoặc có ít nhất một phần tử.");
        if (targetUserIds is { Count: 0 })
            throw new BadRequestException("TargetUserIds phải để trống hoặc có ít nhất một phần tử.");

        switch (scope)
        {
            case AnnouncementScopes.Semester:
            case AnnouncementScopes.GroupsWithoutTopic:
            case AnnouncementScopes.GroupsUnderstaffed:
            case AnnouncementScopes.Students:
            case AnnouncementScopes.StudentsWithoutGroup:
                if (!semesterId.HasValue || semesterId == Guid.Empty)
                    throw new BadRequestException("Phạm vi này bắt buộc có SemesterId.");
                break;
            case AnnouncementScopes.Role:
                if (string.IsNullOrWhiteSpace(targetRole))
                    throw new BadRequestException("Phạm vi theo vai trò bắt buộc có TargetRole.");
                break;
            case AnnouncementScopes.Group:
                if (targetGroupIds is not { Count: > 0 })
                    throw new BadRequestException("Phạm vi nhóm bắt buộc có TargetGroupIds.");
                break;
        }

        if (scope == AnnouncementScopes.Group && targetUserIds is { Count: > 0 })
            throw new BadRequestException("Phạm vi nhóm không dùng TargetUserIds.");
        if (targetGroupIds is { Count: > 0 } && scope is not (AnnouncementScopes.Group or AnnouncementScopes.GroupsWithoutTopic or AnnouncementScopes.GroupsUnderstaffed))
            throw new BadRequestException("TargetGroupIds chỉ dùng cho phạm vi group, groups_without_topic và groups_understaffed.");
        if (targetUserIds is { Count: > 0 } && scope is not (AnnouncementScopes.Students or AnnouncementScopes.StudentsWithoutGroup))
            throw new BadRequestException("Chỉ phạm vi sinh viên mới nhận danh sách sinh viên cụ thể.");
        if (majorId.HasValue && (scope != AnnouncementScopes.Students || majorId == Guid.Empty))
            throw new BadRequestException("Chuyên ngành chỉ dùng cho thông báo chung dành cho sinh viên.");
        if (scope == AnnouncementScopes.Students && !string.IsNullOrWhiteSpace(targetRole))
            throw new BadRequestException("Phạm vi sinh viên không dùng TargetRole.");
    }

    private static (int Page, int PageSize) NormalizePagination(int page, int pageSize)
    {
        if (page <= 0)
            page = 1;
        if (pageSize <= 0)
            pageSize = 25;
        return (page, Math.Min(pageSize, MaxPreviewPageSize));
    }
}
