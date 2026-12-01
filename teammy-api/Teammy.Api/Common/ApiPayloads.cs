namespace Teammy.Api.Common;

// Các dữ liệu nhỏ trả về trong ResponseData<T>.data.

public sealed record CreatedDto(Guid Id);

public sealed record CreatedFeedbackDto(Guid FeedbackId);

public sealed record CreatedPositionDto(Guid PositionId);

public sealed record ChatSessionRefDto(Guid SessionId);

public sealed record InvitationRefDto(Guid InvitationId);

public sealed record InvitationRefsDto(IReadOnlyList<Guid> InvitationIds);

public sealed record SentInvitationDto(Guid InvitationId, string LeaderName);
