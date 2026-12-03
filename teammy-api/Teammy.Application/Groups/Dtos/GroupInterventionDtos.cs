namespace Teammy.Application.Groups.Dtos;

public sealed record PlaceStudentRequest(Guid UserId, string? Reason);

public sealed record TransferMemberRequest(Guid TargetGroupId, string? Reason);

public sealed record RemoveMemberRequest(string? Reason);

public sealed record ChangeLeaderRequest(Guid NewLeaderUserId, string? Reason);

public sealed record DissolveGroupRequest(string? Reason);

public sealed record MergeGroupsRequest(Guid KeepGroupId, string? Reason);
