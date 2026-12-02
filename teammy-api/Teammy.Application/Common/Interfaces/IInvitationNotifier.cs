using Teammy.Application.Invitations.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IInvitationNotifier
{
    Task NotifyInvitationCreatedAsync(Guid inviteeUserId, InvitationRealtimeDto dto, CancellationToken ct);
    Task NotifyInvitationStatusAsync(Guid inviteeUserId, Guid invitationId, string status, CancellationToken ct);
    Task NotifyGroupPendingAsync(Guid groupId, CancellationToken ct);
    /// <summary>Báo trưởng nhóm có đơn ứng tuyển mới, gửi thẳng tới người dùng (không cần đang mở trang nhóm).</summary>
    Task NotifyApplicationReceivedAsync(Guid leaderUserId, Guid groupId, string? groupName, ApplicationRealtimeDto application, CancellationToken ct);
}
