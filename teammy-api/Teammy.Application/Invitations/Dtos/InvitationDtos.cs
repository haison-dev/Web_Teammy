namespace Teammy.Application.Invitations.Dtos;

public sealed record InvitationListItemDto(
    Guid   InvitationId,
    string Type,
    string Status,
    DateTime CreatedAt,
    DateTime? ExpiresAt,
    Guid   InvitedBy,
    string? InvitedByName,
    Guid   GroupId,
    string? GroupName,
    Guid   SemesterId,
    string? SemesterLabel,
    Guid?  MajorId,
    string? MajorName,
    Guid?  TopicId,
    string? TopicTitle,
    string? Message
);

public sealed record InvitationDetailDto(
    Guid   InvitationId,
    Guid   InviteeUserId,
    Guid   InvitedBy,
    string Type,
    string Status,
    DateTime CreatedAt,
    DateTime? RespondedAt,
    DateTime? ExpiresAt,
    Guid   GroupId,
    Guid   SemesterId,
    string? GroupName,
    string? InviteeEmail,
    Guid?  TopicId,
    string? TopicTitle,
    string? Message
);

public sealed record InvitationRealtimeDto(
    Guid InvitationId,
    Guid GroupId,
    string? GroupName,
    string Type,
    string Status,
    DateTime CreatedAt,
    Guid InvitedBy,
    Guid? TopicId,
    string? TopicTitle
);

/// <summary>Đơn ứng tuyển mới gửi realtime cho trưởng nhóm (sự kiện "PendingUpdated", trong mảng candidates).</summary>
public sealed record ApplicationRealtimeDto(
    Guid Id,
    Guid UserId,
    string UserName,
    string UserEmail,
    string? UserAvatar,
    string? Message,
    string Status,
    DateTime AppliedAt
);
