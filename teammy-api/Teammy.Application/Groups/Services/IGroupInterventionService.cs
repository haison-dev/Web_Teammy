using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Groups.Services;

/// <summary>Moderator can thiệp vào thành viên của nhóm. Mọi thao tác bắt buộc có lý do và được ghi nhật ký.</summary>
public interface IGroupInterventionService
{
    Task PlaceStudentAsync(Guid groupId, Guid actorUserId, PlaceStudentRequest request, CancellationToken ct);
    Task TransferMemberAsync(Guid fromGroupId, Guid userId, Guid actorUserId, TransferMemberRequest request, CancellationToken ct);
    Task ChangeLeaderAsync(Guid groupId, Guid actorUserId, ChangeLeaderRequest request, CancellationToken ct);
    Task DissolveGroupAsync(Guid groupId, Guid actorUserId, DissolveGroupRequest request, CancellationToken ct);
    Task MergeGroupsAsync(Guid sourceGroupId, Guid actorUserId, MergeGroupsRequest request, CancellationToken ct);
    Task RemoveMemberAsync(Guid groupId, Guid userId, Guid actorUserId, RemoveMemberRequest request, CancellationToken ct);
}
