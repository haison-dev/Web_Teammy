using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Auth;
using Teammy.Api.Common;
using Teammy.Application.Groups.Services;
using Teammy.Domain.Authorization;

namespace Teammy.Api.Controllers;

[Route("api/moderator/groups/{groupId:guid}")]
[HasPermission(Permissions.Groups.AssignTopicMentor)]
public sealed class ModeratorGroupTopicMentorController(IGroupTopicMentorService service) : BaseApiController
{
    public sealed record AssignTopicRequest(Guid TopicId, string? Reason);
    public sealed record SetMentorsRequest(IReadOnlyList<Guid>? MentorIds, string? Reason);
    public sealed record InterventionReason(string? Reason);

    [HttpPost("topic")]
    public async Task<ActionResult<ResponseData<object>>> AssignTopic(Guid groupId, AssignTopicRequest request, CancellationToken ct)
    {
        await service.SetTopicAsync(groupId, CurrentUserId, request.TopicId, request.Reason, ct);
        return Success();
    }

    [HttpPost("topic/release")]
    public async Task<ActionResult<ResponseData<object>>> ReleaseTopic(Guid groupId, InterventionReason request, CancellationToken ct)
    {
        await service.SetTopicAsync(groupId, CurrentUserId, null, request.Reason, ct);
        return Success();
    }

    [HttpPost("mentors")]
    public async Task<ActionResult<ResponseData<object>>> SetMentors(Guid groupId, SetMentorsRequest request, CancellationToken ct)
    {
        await service.SetMentorsAsync(groupId, CurrentUserId, request.MentorIds, request.Reason, ct);
        return Success();
    }

    [HttpPost("mentor-invitations/{invitationId:guid}/revoke")]
    public async Task<ActionResult<ResponseData<object>>> RevokeInvitation(Guid groupId, Guid invitationId, InterventionReason request, CancellationToken ct)
    {
        await service.HandleInvitationAsync(groupId, invitationId, CurrentUserId, request.Reason, remind: false, ct);
        return Success();
    }

    [HttpPost("mentor-invitations/{invitationId:guid}/remind")]
    public async Task<ActionResult<ResponseData<object>>> RemindInvitation(Guid groupId, Guid invitationId, InterventionReason request, CancellationToken ct)
    {
        await service.HandleInvitationAsync(groupId, invitationId, CurrentUserId, request.Reason, remind: true, ct);
        return Success();
    }
}
