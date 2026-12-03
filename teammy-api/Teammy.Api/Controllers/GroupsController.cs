using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Api.Common;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Chat.Services;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Groups.Services;
using Teammy.Application.Invitations.Services;

namespace Teammy.Api.Controllers;

[Route("api/groups")]
public sealed class GroupsController(
    IGroupService service,
    IGroupPendingService pending,
    IInvitationService invitations,
    IGroupChatService chat,
    IActivityLogService activityLog) : BaseApiController
{
    public sealed record TransferLeaderRequest(Guid NewLeaderUserId);
    public sealed record UpdateGroupRequestBody(string? Name, string? Description, int? MaxMembers, IReadOnlyList<string>? Skills);
    public sealed record InviteUserRequest(Guid UserId);
    public sealed record InviteMentorRequest(Guid TopicId, Guid MentorUserId, string? Message);
    public sealed record MentorSelfRequest(Guid TopicId, string? Message);
    public sealed record AssignRoleRequest(string RoleName);
    public sealed record ReplaceRolesRequest(IReadOnlyList<string> Roles);
    public sealed record PendingActionBody(string Type, Guid? PostId);

    // Nhật ký hoạt động của nhóm
    [HttpGet("{id:guid}/activity")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ActivityLogDto>>>> GetActivity(Guid id, [FromQuery] int limit = 50, [FromQuery] DateTime? before = null, CancellationToken ct = default)
        => Success(await activityLog.GetGroupFeedAsync(id, CurrentUserId, new ActivityLogListRequest { Limit = limit, Before = before }, ct));

    // Nhóm
    [HttpPost]
    [Authorize]
    public async Task<ActionResult<ResponseData<CreatedDto>>> Create([FromBody] CreateGroupRequest req, CancellationToken ct)
        => Success(new CreatedDto(await service.CreateGroupAsync(CurrentUserId, req, ct)));

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<GroupSummaryDto>>>> List([FromQuery] string? status, [FromQuery] Guid? majorId, [FromQuery] Guid? topicId, CancellationToken ct)
        => Success(await service.ListGroupsAsync(status, majorId, topicId, ct, runAutomaticTransitions: !User.IsInRole("moderator")));

    [HttpGet("{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<GroupDetailViewDto>>> GetById([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.GetDetailViewAsync(id, ct, runAutomaticTransitions: !User.IsInRole("moderator")));

    [HttpGet("my")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<MyGroupViewDto>>>> My([FromQuery] Guid? semesterId, CancellationToken ct)
        => Success(await service.ListMyGroupsAsync(CurrentUserId, semesterId, ct));

    [HttpGet("membership")]
    [Authorize]
    public async Task<ActionResult<ResponseData<UserGroupCheckDto>>> CheckMembership(
        [FromQuery] Guid? userId,
        [FromQuery] Guid? semesterId,
        [FromQuery] bool includePending = true,
        CancellationToken ct = default)
        => Success(await service.CheckUserGroupAsync(userId ?? CurrentUserId, semesterId, includePending, ct));

    [HttpPatch("{id:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Update([FromRoute] Guid id, [FromBody] UpdateGroupRequestBody body, CancellationToken ct)
    {
        var req = new UpdateGroupRequest
        {
            Name = body.Name,
            Description = body.Description,
            MaxMembers = body.MaxMembers,
            Skills = body.Skills
        };
        await service.UpdateGroupAsync(id, CurrentUserId, req, ct);
        return Success();
    }

    // Vòng đời nhóm
    [HttpPost("{id:guid}/activate")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Activate([FromRoute] Guid id, CancellationToken ct)
    {
        await service.ConfirmActiveAsync(id, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/close")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Close([FromRoute] Guid id, CancellationToken ct)
    {
        await service.RequestCloseGroupAsync(id, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/close/confirm")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> ConfirmClose([FromRoute] Guid id, CancellationToken ct)
    {
        await service.ConfirmCloseGroupAsync(id, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/close/reject")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> RejectClose([FromRoute] Guid id, CancellationToken ct)
    {
        await service.RejectCloseGroupAsync(id, CurrentUserId, ct);
        return Success();
    }

    // Thành viên
    [HttpGet("{id:guid}/members")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<GroupMemberDto>>>> Members([FromRoute] Guid id, CancellationToken ct)
        => Success(await service.ListActiveMembersAsync(id, ct));

    [HttpDelete("{id:guid}/members/me")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> Leave([FromRoute] Guid id, CancellationToken ct)
    {
        await service.LeaveGroupAsync(id, CurrentUserId, ct);
        return Success();
    }

    [HttpDelete("{id:guid}/members/{userId:guid}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> ForceRemoveMember([FromRoute] Guid id, [FromRoute] Guid userId, CancellationToken ct)
    {
        await service.ForceRemoveMemberAsync(id, CurrentUserId, userId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/leader/transfer")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> TransferLeader([FromRoute] Guid id, [FromBody] TransferLeaderRequest req, CancellationToken ct)
    {
        await service.TransferLeadershipAsync(id, CurrentUserId, req.NewLeaderUserId, ct);
        return Success();
    }

    // Vai trò thành viên
    [HttpGet("{groupId:guid}/members/{userId:guid}/roles")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<GroupMemberRoleDto>>>> GetMemberRoles([FromRoute] Guid groupId, [FromRoute] Guid userId, CancellationToken ct)
        => Success(await service.ListMemberRolesAsync(groupId, CurrentUserId, userId, ct));

    [HttpPost("{groupId:guid}/members/{userId:guid}/roles")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> AddMemberRole([FromRoute] Guid groupId, [FromRoute] Guid userId, [FromBody] AssignRoleRequest req, CancellationToken ct)
    {
        await service.AddMemberRoleAsync(groupId, CurrentUserId, userId, req.RoleName, ct);
        return Success();
    }

    [HttpDelete("{groupId:guid}/members/{userId:guid}/roles/{roleName}")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> RemoveMemberRole([FromRoute] Guid groupId, [FromRoute] Guid userId, [FromRoute] string roleName, CancellationToken ct)
    {
        await service.RemoveMemberRoleAsync(groupId, CurrentUserId, userId, roleName, ct);
        return Success();
    }

    [HttpPut("{groupId:guid}/members/{userId:guid}/roles")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> ReplaceMemberRoles([FromRoute] Guid groupId, [FromRoute] Guid userId, [FromBody] ReplaceRolesRequest req, CancellationToken ct)
    {
        await service.ReplaceMemberRolesAsync(groupId, CurrentUserId, userId, req.Roles, ct);
        return Success();
    }

    // Lời mời và mục chờ xử lý
    [HttpPost("{id:guid}/invites")]
    [Authorize]
    public async Task<ActionResult<ResponseData<SentInvitationDto>>> Invite([FromRoute] Guid id, [FromBody] InviteUserRequest req, CancellationToken ct)
    {
        var invitationId = await invitations.InviteUserAsync(id, req.UserId, CurrentUserId, null, ct);
        var leaderName = User.GetDisplayName() ?? string.Empty;
        return Success(new SentInvitationDto(invitationId, leaderName));
    }

    [HttpPost("{id:guid}/mentor-invites")]
    [Authorize]
    public async Task<ActionResult<ResponseData<InvitationRefsDto>>> InviteMentor([FromRoute] Guid id, [FromBody] InviteMentorRequest req, CancellationToken ct)
        => Success(new InvitationRefsDto(
            await invitations.InviteMentorAsync(id, req.TopicId, req.MentorUserId, CurrentUserId, req.Message, ct)));

    [HttpPost("{id:guid}/mentor-requests")]
    [Authorize]
    public async Task<ActionResult<ResponseData<InvitationRefDto>>> RequestMentor([FromRoute] Guid id, [FromBody] MentorSelfRequest req, CancellationToken ct)
        => Success(new InvitationRefDto(
            await invitations.RequestMentorAsync(id, req.TopicId, CurrentUserId, req.Message, ct)));

    [HttpGet("{id:guid}/pending")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<GroupPendingItemDto>>>> UnifiedPending([FromRoute] Guid id, CancellationToken ct)
        => Success(await pending.ListAsync(id, CurrentUserId, ct));

    [HttpPost("{id:guid}/pending/{pendingId:guid}/accept")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UnifiedAccept([FromRoute] Guid id, [FromRoute] Guid pendingId, [FromBody] PendingActionBody body, CancellationToken ct)
    {
        await pending.AcceptAsync(pendingId, body.Type, body.PostId, CurrentUserId, ct);
        return Success();
    }

    [HttpPost("{id:guid}/pending/{pendingId:guid}/reject")]
    [Authorize]
    public async Task<ActionResult<ResponseData<object>>> UnifiedReject([FromRoute] Guid id, [FromRoute] Guid pendingId, [FromBody] PendingActionBody body, CancellationToken ct)
    {
        await pending.RejectAsync(pendingId, body.Type, body.PostId, CurrentUserId, ct);
        return Success();
    }

    // Trò chuyện nhóm
    [HttpGet("{id:guid}/chat/messages")]
    [Authorize]
    public async Task<ActionResult<ResponseData<IReadOnlyList<ChatMessageDto>>>> GetChatMessages([FromRoute] Guid id, [FromQuery] int limit = 50, [FromQuery] int offset = 0, CancellationToken ct = default)
        => Success(await chat.ListMessagesAsync(id, CurrentUserId, limit, offset, ct));

    [HttpPost("{id:guid}/chat/messages")]
    [Authorize]
    public async Task<ActionResult<ResponseData<ChatMessageDto>>> SendChatMessage([FromRoute] Guid id, [FromBody] SendChatMessageRequest request, CancellationToken ct)
        => Success(await chat.SendMessageAsync(id, CurrentUserId, request, ct));
}
