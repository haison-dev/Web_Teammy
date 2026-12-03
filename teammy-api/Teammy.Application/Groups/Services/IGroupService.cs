using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Groups.Services;

public interface IGroupService
{
    Task<Guid> CreateGroupAsync(Guid creatorUserId, CreateGroupRequest req, CancellationToken ct);
    Task<IReadOnlyList<GroupSummaryDto>> ListGroupsAsync(string? status, Guid? majorId, Guid? topicId, CancellationToken ct, bool runAutomaticTransitions = true);
    Task<GroupDetailDto?> GetGroupAsync(Guid id, CancellationToken ct);
    Task LeaveGroupAsync(Guid groupId, Guid userId, CancellationToken ct);
    Task ConfirmActiveAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task<IReadOnlyList<MyGroupViewDto>> ListMyGroupsAsync(Guid currentUserId, Guid? semesterId, CancellationToken ct);
    Task<GroupDetailViewDto> GetDetailViewAsync(Guid groupId, CancellationToken ct, bool runAutomaticTransitions = true);
    Task<IReadOnlyList<GroupMemberDto>> ListActiveMembersAsync(Guid groupId, CancellationToken ct);
    Task RequestCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task ConfirmCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task RejectCloseGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task TransferLeadershipAsync(Guid groupId, Guid currentUserId, Guid newLeaderUserId, CancellationToken ct);
    Task<UserGroupCheckDto> CheckUserGroupAsync(Guid targetUserId, Guid? semesterId, bool includePending, CancellationToken ct);
    Task UpdateGroupAsync(Guid groupId, Guid currentUserId, UpdateGroupRequest req, CancellationToken ct);
    Task ForceRemoveMemberAsync(Guid groupId, Guid leaderUserId, Guid targetUserId, CancellationToken ct);
    Task<IReadOnlyList<GroupMemberRoleDto>> ListMemberRolesAsync(Guid groupId, Guid currentUserId, Guid memberUserId, CancellationToken ct);
    Task AddMemberRoleAsync(Guid groupId, Guid currentUserId, Guid memberUserId, string roleName, CancellationToken ct);
    Task RemoveMemberRoleAsync(Guid groupId, Guid currentUserId, Guid memberUserId, string roleName, CancellationToken ct);
    Task ReplaceMemberRolesAsync(Guid groupId, Guid currentUserId, Guid memberUserId, IReadOnlyCollection<string> roles, CancellationToken ct);
}
