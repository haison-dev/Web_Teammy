using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Feedback.Dtos;
using Teammy.Application.Feedback.Services;
using Teammy.Application.Groups.Dtos;
using Teammy.Tests.Meetings;

namespace Teammy.Tests.Feedback;

public sealed class MentorFeedbackServiceTests
{
    private static readonly Guid GroupId = Guid.NewGuid();
    private static readonly Guid MentorId = Guid.NewGuid();
    private static readonly Guid LeaderId = Guid.NewGuid();

    private sealed class Env
    {
        public string GroupStatus = "active";
        public bool IsLeader = true;
        public bool IsMentor = true;
        public string FeedbackStatus = "submitted";
        public string? SavedStatus;
        public int Created;
        public readonly List<ActivityLogCreateRequest> Logged = [];

        public GroupFeedbackDto Feedback => new(Guid.NewGuid(), GroupId, MentorId, "Mentor", null, null, "teamwork", "Tóm tắt", null, 3, null, null, FeedbackStatus, null, DateTime.UtcNow, DateTime.UtcNow, null);

        public MentorFeedbackService Service()
        {
            var feedback = Feedback;
            return new(
                Stub<IGroupReadOnlyQueries>.Create(("GetGroupAsync", _ => new GroupDetailDto(GroupId, Guid.NewGuid(), "Nhóm A", null, GroupStatus, 6, null, null, 4, null, null))),
                Stub<IGroupAccessQueries>.Create(("IsLeaderAsync", _ => IsLeader), ("IsMentorAsync", _ => IsMentor)),
                Stub<IGroupFeedbackRepository>.Create(
                    ("CreateAsync", _ => { Created++; return Guid.NewGuid(); }),
                    ("UpdateStatusAsync", a => { SavedStatus = (string)a[1]!; return null; })),
                Stub<IGroupFeedbackReadOnlyQueries>.Create(("GetAsync", _ => feedback)),
                Stub<IActivityLogService>.Create(("LogAsync", a => { Logged.Add((ActivityLogCreateRequest)a[0]!); return null; })));
        }
    }

    private static SubmitGroupFeedbackRequest Submit(string? blockers = null)
        => new() { Category = "teamwork", Summary = "Tóm tắt", Details = "Chi tiết", Rating = 4, Blockers = blockers, NextSteps = "Bước tiếp theo" };

    [Fact]
    public async Task Submit_without_blockers_succeeds_and_notifies_group()
    {
        var env = new Env();
        await env.Service().SubmitAsync(GroupId, MentorId, Submit(), default);

        Assert.Equal(1, env.Created);
        Assert.True(env.Logged.Single().NotifyGroup);
    }

    [Fact]
    public async Task Submit_rejects_closed_group()
    {
        var env = new Env { GroupStatus = "closed" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().SubmitAsync(GroupId, MentorId, Submit(), default));
        Assert.Equal(0, env.Created);
    }

    [Fact]
    public async Task Submit_rejects_user_who_is_not_the_groups_mentor()
    {
        var env = new Env { IsMentor = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().SubmitAsync(GroupId, MentorId, Submit(), default));
    }

    [Fact]
    public async Task UpdateStatus_saves_and_notifies_the_mentor()
    {
        var env = new Env();
        await env.Service().UpdateStatusAsync(GroupId, env.Feedback.FeedbackId, LeaderId, new UpdateGroupFeedbackStatusRequest { Status = "acknowledged" }, default);

        Assert.Equal("acknowledged", env.SavedStatus);
        Assert.Equal([MentorId], env.Logged.Single().NotifyUserIds);
    }

    [Fact]
    public async Task UpdateStatus_rejects_resolved_feedback()
    {
        var env = new Env { FeedbackStatus = "resolved" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().UpdateStatusAsync(GroupId, env.Feedback.FeedbackId, LeaderId, new UpdateGroupFeedbackStatusRequest { Status = "acknowledged" }, default));
        Assert.Null(env.SavedStatus);
    }

    [Fact]
    public async Task UpdateStatus_rejects_same_status()
    {
        var env = new Env { FeedbackStatus = "acknowledged" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().UpdateStatusAsync(GroupId, env.Feedback.FeedbackId, LeaderId, new UpdateGroupFeedbackStatusRequest { Status = "acknowledged" }, default));
    }

    [Fact]
    public async Task UpdateStatus_rejects_non_leader()
    {
        var env = new Env { IsLeader = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().UpdateStatusAsync(GroupId, env.Feedback.FeedbackId, LeaderId, new UpdateGroupFeedbackStatusRequest { Status = "acknowledged" }, default));
    }

    [Theory]
    [InlineData("acknowledged")]
    [InlineData("follow_up_requested")]
    [InlineData("resolved")]
    public async Task Update_rejects_feedback_the_group_already_handled(string status)
    {
        var env = new Env { FeedbackStatus = status };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().UpdateAsync(GroupId, env.Feedback.FeedbackId, MentorId, new UpdateGroupFeedbackRequest { Summary = "Mới" }, default));
    }
}
