using Teammy.Application.Invitations.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IInvitationReadOnlyQueries
{
    Task<InvitationDetailDto?> GetAsync(Guid invitationId, CancellationToken ct);
    Task<IReadOnlyList<InvitationListItemDto>> ListForUserAsync(Guid userId, string? status, Guid? semesterId, Guid? majorId, CancellationToken ct);
    // Kiểm tra đã có lời mời cho (groupId, người được mời) chưa; trả về id và trạng thái
    Task<(Guid InvitationId, string Status, Guid? TopicId)?> FindAnyAsync(Guid groupId, Guid inviteeUserId, CancellationToken ct);

    // Kiểm tra nhóm có lời mời mentor (theo đề tài) đang chờ hay không
    Task<Guid?> GetPendingMentorTopicAsync(Guid groupId, CancellationToken ct);

    Task<IReadOnlyList<(Guid InvitationId, Guid InviteeUserId, Guid InvitedBy)>> ListPendingMentorInvitesForGroupTopicAsync(
        Guid groupId,
        Guid topicId,
        Guid exceptInvitationId,
        CancellationToken ct);
}
