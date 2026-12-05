namespace Teammy.Application.Common.Interfaces;

public interface IGroupAccessQueries
{
    Task<Guid?> GetChatSessionIdAsync(Guid groupId, CancellationToken ct);
    Task<bool> CanViewWorkspaceAsync(Guid groupId, Guid userId, CancellationToken ct);
    /// <summary>Người có quyền xem mọi nhóm (groups.monitor hoặc business.view), không cần quan hệ với nhóm.</summary>
    Task<bool> CanMonitorAllGroupsAsync(Guid userId, CancellationToken ct);
    Task<bool> IsMemberAsync(Guid groupId, Guid userId, CancellationToken ct);
    Task<bool> IsLeaderAsync(Guid groupId, Guid userId, CancellationToken ct);
    Task<bool> IsMentorAsync(Guid groupId, Guid userId, CancellationToken ct);
    /// <summary>Thành viên, trưởng nhóm và mentor của nhóm (không trùng).</summary>
    Task<IReadOnlyList<Guid>> ListParticipantUserIdsAsync(Guid groupId, CancellationToken ct);
    Task<bool> AreAllMembersAsync(Guid groupId, IReadOnlyCollection<Guid> userIds, CancellationToken ct);
}
