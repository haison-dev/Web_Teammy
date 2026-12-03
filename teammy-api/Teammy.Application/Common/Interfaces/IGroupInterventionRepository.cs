namespace Teammy.Application.Common.Interfaces;

/// <param name="MemberIds">Thành viên bị gỡ khỏi nhóm.</param>
/// <param name="ReleasedTopicId">Đề tài được nhả về trạng thái mở, nếu nhóm đang giữ đề tài.</param>
/// <param name="RevokedInvitations">Lời mời đang chờ bị thu hồi.</param>
public sealed record GroupDissolveOutcome(
    IReadOnlyList<Guid> MemberIds,
    Guid? ReleasedTopicId,
    IReadOnlyList<(Guid InvitationId, Guid InviteeUserId)> RevokedInvitations);

/// <param name="MovedMemberIds">Thành viên chuyển sang nhóm giữ lại.</param>
/// <param name="TopicMoved">Nhóm giữ lại nhận luôn đề tài và mentor của nhóm nguồn.</param>
/// <param name="ReleasedTopicId">Đề tài của nhóm nguồn được nhả về mở khi nhóm giữ lại đã có đề tài.</param>
/// <param name="MovedTasks">Số công việc chuyển sang bảng của nhóm giữ lại.</param>
public sealed record GroupMergeOutcome(
    IReadOnlyList<Guid> MovedMemberIds,
    bool TopicMoved,
    Guid? ReleasedTopicId,
    int MovedTasks,
    IReadOnlyList<(Guid InvitationId, Guid InviteeUserId)> RevokedInvitations);

/// <summary>Ghi dữ liệu cho việc giải tán và gộp nhóm. Quy tắc nghiệp vụ nằm ở service.</summary>
public interface IGroupInterventionRepository
{
    /// <summary>Đóng nhóm, gỡ thành viên (<c>removed</c>), nhả đề tài, thu hồi lời mời và từ chối đơn còn chờ.</summary>
    Task<GroupDissolveOutcome> DissolveAsync(Guid groupId, CancellationToken ct);

    /// <summary>Chuyển thành viên, backlog, công việc và cột mốc của nhóm nguồn sang nhóm giữ lại rồi đóng nhóm nguồn.</summary>
    Task<GroupMergeOutcome> MergeAsync(Guid sourceGroupId, Guid keepGroupId, CancellationToken ct);

    Task<Guid?> SetTopicAsync(Guid groupId, Guid? topicId, CancellationToken ct);
    Task SetMentorsAsync(Guid groupId, IReadOnlyList<Guid> mentorIds, CancellationToken ct);
    Task<IReadOnlyList<(Guid InvitationId, Guid InviteeUserId, Guid GroupId)>> RevokeMentorInvitationsAsync(
        Guid groupId, Guid? assignedTopicId, CancellationToken ct);
}
