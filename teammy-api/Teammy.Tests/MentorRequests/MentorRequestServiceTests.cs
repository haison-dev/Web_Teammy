using Microsoft.Extensions.Logging.Abstractions;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.MentorRequests.Dtos;
using Teammy.Application.MentorRequests.Services;
using Teammy.Tests.Meetings;

namespace Teammy.Tests.MentorRequests;

public sealed class MentorRequestServiceTests
{
    private static readonly Guid GroupId = Guid.NewGuid();
    private static readonly Guid RequestId = Guid.NewGuid();
    private static readonly Guid SubmissionId = Guid.NewGuid();
    private static readonly Guid MentorId = Guid.NewGuid();
    private static readonly Guid StudentId = Guid.NewGuid();

    private sealed class InlineUnitOfWork : IUnitOfWork
    {
        public Task ExecuteAsync(Func<Task> action, CancellationToken ct) => action();
        public Task<T> ExecuteAsync<T>(Func<Task<T>> action, CancellationToken ct) => action();
    }

    private sealed class Env
    {
        public string GroupStatus = "active";
        public bool IsMember = true;
        public bool IsMentor = true;
        public string RequestStatus = "open";
        public readonly DateTime RequestUpdatedAt = DateTime.UtcNow;
        public bool StatusSaved = true;
        public bool SubmissionReviewed;
        public bool ReviewSaved = true;
        public bool FailNotification;
        public int Submissions;
        public string? SavedStatus;
        public string? SavedDecision;
        public readonly List<string> DeletedFiles = [];
        public readonly List<ActivityLogCreateRequest> Logged = [];

        private MentorRequestDto Request => new(RequestId, GroupId, MentorId, "Mentor", null, "Viết SRS", null, null, RequestStatus, false, 1, DateTime.UtcNow, RequestUpdatedAt);

        private RequestSubmissionDto Submission => new(SubmissionId, 1, StudentId, "Sinh viên", null, null, "https://docs.example.com/srs", DateTime.UtcNow, [],
            SubmissionReviewed ? new RequestReviewDto("changes_requested", "Sửa lại", null, MentorId, "Mentor", DateTime.UtcNow) : null);

        public MentorRequestService Service() => new(
            Stub<IMentorRequestQueries>.Create(
                ("GetAsync", _ => Request),
                ("ListSubmissionsAsync", _ => (IReadOnlyList<RequestSubmissionDto>)[Submission])),
            Stub<IMentorRequestRepository>.Create(
                ("CreateAsync", _ => RequestId),
                ("AddSubmissionAsync", _ => { Submissions++; return SubmissionId; }),
                ("TrySetStatusAsync", a =>
                {
                    Assert.Equal(RequestStatus, (string)a[1]!);
                    Assert.Equal(RequestUpdatedAt, (DateTime)a[2]!);
                    if (StatusSaved) SavedStatus = (string)a[3]!;
                    return StatusSaved;
                }),
                ("ReviewAsync", a => { SavedDecision = (string)a[1]!; return ReviewSaved; })),
            Stub<IGroupReadOnlyQueries>.Create(("GetGroupAsync", _ => new GroupDetailDto(GroupId, Guid.NewGuid(), "Nhóm A", null, GroupStatus, 6, null, null, 4, null, null))),
            Stub<IGroupAccessQueries>.Create(("IsMemberAsync", _ => IsMember), ("IsMentorAsync", _ => IsMentor)),
            Stub<IFileStorage>.Create(
                ("SaveAsync", _ => "submission.pdf"),
                ("DeleteAsync", a => { DeletedFiles.Add((string)a[0]!); return null; })),
            new InlineUnitOfWork(),
            Stub<IActivityLogService>.Create(("LogAsync", a =>
            {
                if (FailNotification) throw new IOException("Không ghi được thông báo.");
                Logged.Add((ActivityLogCreateRequest)a[0]!);
                return null;
            })),
            NullLogger<MentorRequestService>.Instance);
    }

    private static SubmitWorkInput Work(string? link = "https://docs.example.com/srs") => new(null, link, []);

    private static ReviewSubmissionRequest Review(string decision, string? comment = null) => new() { Decision = decision, Comment = comment };

    [Fact]
    public async Task Create_notifies_the_group()
    {
        var env = new Env();
        await env.Service().CreateAsync(GroupId, MentorId, new CreateMentorRequestRequest { Title = "Viết SRS" }, default);

        Assert.True(env.Logged.Single().NotifyGroup);
    }

    [Fact]
    public async Task Create_rejects_user_who_is_not_the_groups_mentor()
    {
        var env = new Env { IsMentor = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().CreateAsync(GroupId, MentorId, new CreateMentorRequestRequest { Title = "Viết SRS" }, default));
    }

    [Fact]
    public async Task Create_rejects_closed_group()
    {
        var env = new Env { GroupStatus = "closed" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateAsync(GroupId, MentorId, new CreateMentorRequestRequest { Title = "Viết SRS" }, default));
    }

    [Fact]
    public async Task Submit_with_link_moves_request_to_submitted_and_notifies_the_mentor()
    {
        var env = new Env();
        await env.Service().SubmitAsync(GroupId, RequestId, StudentId, Work(), default);

        Assert.Equal(1, env.Submissions);
        Assert.Equal("submitted", env.SavedStatus);
        Assert.Equal([MentorId], env.Logged.Single().NotifyUserIds);
    }

    [Fact]
    public async Task Submit_again_is_allowed_after_changes_were_requested()
    {
        var env = new Env { RequestStatus = "changes_requested" };
        await env.Service().SubmitAsync(GroupId, RequestId, StudentId, Work(), default);

        Assert.Equal("submitted", env.SavedStatus);
    }

    [Fact]
    public async Task Submit_keeps_committed_file_when_notification_fails()
    {
        var env = new Env { FailNotification = true };
        using var file = new MemoryStream([1]);
        var work = new SubmitWorkInput(null, null, [new("submission.pdf", "application/pdf", file.Length, file)]);

        var id = await env.Service().SubmitAsync(GroupId, RequestId, StudentId, work, default);

        Assert.Equal(SubmissionId, id);
        Assert.Equal(1, env.Submissions);
        Assert.Equal("submitted", env.SavedStatus);
        Assert.Empty(env.DeletedFiles);
    }

    [Fact]
    public async Task Submit_discards_upload_when_request_changed_while_uploading()
    {
        var env = new Env { StatusSaved = false };
        using var file = new MemoryStream([1]);
        var work = new SubmitWorkInput(null, null, [new("submission.pdf", "application/pdf", file.Length, file)]);

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().SubmitAsync(GroupId, RequestId, StudentId, work, default));

        Assert.Equal(0, env.Submissions);
        Assert.Equal(["submission.pdf"], env.DeletedFiles);
        Assert.Empty(env.Logged);
    }

    [Fact]
    public async Task Review_does_not_change_submission_when_request_changed()
    {
        var env = new Env { RequestStatus = "submitted", StatusSaved = false };

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("approved"), default));

        Assert.Null(env.SavedDecision);
        Assert.Empty(env.Logged);
    }

    [Fact]
    public async Task Submit_rejects_empty_work()
    {
        var env = new Env();
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().SubmitAsync(GroupId, RequestId, StudentId, Work(null), default));
        Assert.Equal(0, env.Submissions);
    }

    [Fact]
    public async Task Submit_rejects_link_that_is_not_http()
    {
        var env = new Env();
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().SubmitAsync(GroupId, RequestId, StudentId, Work("ftp://example.com/srs"), default));
    }

    [Theory]
    [InlineData("submitted")]
    [InlineData("approved")]
    [InlineData("cancelled")]
    public async Task Submit_rejects_request_that_is_not_waiting_for_work(string status)
    {
        var env = new Env { RequestStatus = status };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().SubmitAsync(GroupId, RequestId, StudentId, Work(), default));
        Assert.Equal(0, env.Submissions);
    }

    [Fact]
    public async Task Submit_rejects_non_member()
    {
        var env = new Env { IsMember = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().SubmitAsync(GroupId, RequestId, StudentId, Work(), default));
    }

    [Fact]
    public async Task Review_approved_closes_the_request_and_notifies_the_group()
    {
        var env = new Env { RequestStatus = "submitted" };
        await env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("approved"), default);

        Assert.Equal("approved", env.SavedStatus);
        Assert.True(env.Logged.Single().NotifyGroup);
    }

    [Fact]
    public async Task Review_succeeds_when_notification_fails()
    {
        var env = new Env { RequestStatus = "submitted", FailNotification = true };
        await env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("approved"), default);

        Assert.Equal("approved", env.SavedDecision);
    }

    [Fact]
    public async Task Cancel_succeeds_when_notification_fails()
    {
        var env = new Env { FailNotification = true };
        await env.Service().CancelAsync(GroupId, RequestId, MentorId, default);

        Assert.Equal("cancelled", env.SavedStatus);
    }

    [Fact]
    public async Task Review_changes_requested_needs_a_comment()
    {
        var env = new Env { RequestStatus = "submitted" };
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("changes_requested"), default));
        Assert.Null(env.SavedDecision);
    }

    [Fact]
    public async Task Review_changes_requested_lets_the_group_submit_again()
    {
        var env = new Env { RequestStatus = "submitted" };
        await env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("changes_requested", "Thiếu use case."), default);

        Assert.Equal("changes_requested", env.SavedStatus);
    }

    [Fact]
    public async Task Review_rejects_request_without_pending_submission()
    {
        var env = new Env { RequestStatus = "open" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("approved"), default));
    }

    [Fact]
    public async Task Review_rejects_submission_that_is_not_in_the_request()
    {
        var env = new Env { RequestStatus = "submitted" };
        await Assert.ThrowsAsync<NotFoundException>(() => env.Service().ReviewAsync(GroupId, RequestId, Guid.NewGuid(), MentorId, Review("approved"), default));
    }

    [Fact]
    public async Task Review_rejects_submission_that_was_already_reviewed()
    {
        var env = new Env { RequestStatus = "submitted", SubmissionReviewed = true };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("approved"), default));
    }

    [Fact]
    public async Task Review_rejects_non_mentor()
    {
        var env = new Env { RequestStatus = "submitted", IsMentor = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().ReviewAsync(GroupId, RequestId, SubmissionId, MentorId, Review("approved"), default));
    }

    [Theory]
    [InlineData("approved")]
    [InlineData("cancelled")]
    public async Task Cancel_rejects_finished_request(string status)
    {
        var env = new Env { RequestStatus = status };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CancelAsync(GroupId, RequestId, MentorId, default));
    }

    [Fact]
    public async Task Cancel_marks_the_request_cancelled()
    {
        var env = new Env { RequestStatus = "changes_requested" };
        await env.Service().CancelAsync(GroupId, RequestId, MentorId, default);

        Assert.Equal("cancelled", env.SavedStatus);
    }
}
