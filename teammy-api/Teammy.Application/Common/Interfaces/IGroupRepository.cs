using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IGroupRepository
{
    Task<Guid> CreateGroupAsync(Guid semesterId, Guid? topicId, Guid? majorId,
        string name, string? description, int maxMembers, string? skillsJson, CancellationToken ct);

    Task AddMembershipAsync(Guid groupId, Guid userId, Guid semesterId, string status, CancellationToken ct);
    Task<string?> LockGroupStatusAsync(Guid groupId, CancellationToken ct);
    Task<bool> LockMembershipUserAsync(Guid userId, CancellationToken ct);
    Task<bool> LeaveGroupAsync(Guid groupId, Guid userId, CancellationToken ct, bool removed = false);
    Task UnassignOpenTasksAsync(Guid groupId, Guid userId, CancellationToken ct);

    Task CloseGroupAsync(Guid groupId, CancellationToken ct);

    Task TransferLeadershipAsync(Guid groupId, Guid currentLeaderUserId, Guid newLeaderUserId, CancellationToken ct);

    Task UpdateGroupAsync(Guid groupId, string? name, string? description, int? maxMembers, Guid? topicId, Guid? mentorId, string? skillsJson, CancellationToken ct);

    // Chỉ cập nhật trạng thái nhóm
    Task SetStatusAsync(Guid groupId, string newStatus, CancellationToken ct);

    Task<IReadOnlyList<GroupMemberRoleDto>> ListMemberRolesAsync(Guid groupId, Guid memberUserId, CancellationToken ct);
    Task AddMemberRoleAsync(Guid groupId, Guid memberUserId, Guid assignedByUserId, string roleName, CancellationToken ct);
    Task RemoveMemberRoleAsync(Guid groupId, Guid memberUserId, string roleName, CancellationToken ct);
    Task ReplaceMemberRolesAsync(Guid groupId, Guid memberUserId, Guid assignedByUserId, IReadOnlyCollection<string> roleNames, CancellationToken ct);

    Task RefreshSkillsForMemberAsync(Guid userId, CancellationToken ct);
}
