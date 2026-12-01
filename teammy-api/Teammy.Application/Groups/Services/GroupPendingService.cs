using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Invitations.Services;
using Teammy.Application.Posts.Services;

namespace Teammy.Application.Groups.Services;

/// <summary>Danh sách chung các mục đang chờ trưởng nhóm xử lý: đơn ứng tuyển và lời mời.</summary>
public sealed class GroupPendingService(
    IGroupReadOnlyQueries groups,
    IRecruitmentPostService posts,
    IInvitationService invitations) : IGroupPendingService
{
    private const string Application = "application";
    private const string Invitation = "invitation";
    private const string MentorInvitation = "mentor_invitation";

    public async Task<IReadOnlyList<GroupPendingItemDto>> ListAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        if (!await groups.IsLeaderAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");

        return await groups.GetUnifiedPendingAsync(groupId, ct);
    }

    public Task AcceptAsync(Guid pendingId, string? type, Guid? postId, Guid currentUserId, CancellationToken ct)
        => Normalize(type) switch
        {
            Application => posts.AcceptAsync(Require(postId), pendingId, currentUserId, ct),
            MentorInvitation => invitations.ApproveMentorInvitationAsync(pendingId, currentUserId, ct),
            _ => throw new BadRequestException($"Loại hỗ trợ: {Application}, {MentorInvitation}.")
        };

    public Task RejectAsync(Guid pendingId, string? type, Guid? postId, Guid currentUserId, CancellationToken ct)
        => Normalize(type) switch
        {
            Application => posts.RejectAsync(Require(postId), pendingId, currentUserId, ct),
            Invitation => invitations.CancelAsync(pendingId, currentUserId, ct),
            MentorInvitation => invitations.RejectMentorInvitationAsync(pendingId, currentUserId, ct),
            _ => throw new BadRequestException($"Loại hỗ trợ: {Application}, {Invitation}, {MentorInvitation}.")
        };

    private static string Normalize(string? type) => (type ?? string.Empty).ToLowerInvariant();

    private static Guid Require(Guid? postId)
        => postId ?? throw new BadRequestException("Đơn ứng tuyển bắt buộc có postId.");
}
