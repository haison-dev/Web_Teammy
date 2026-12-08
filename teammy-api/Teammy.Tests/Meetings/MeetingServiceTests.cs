using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Meetings.Dtos;
using Teammy.Application.Meetings.Services;

namespace Teammy.Tests.Meetings;

public sealed class MeetingServiceTests
{
    private static readonly Guid GroupId = Guid.NewGuid();
    private static readonly Guid MentorId = Guid.NewGuid();
    private static readonly Guid LeaderId = Guid.NewGuid();

    // Giờ bắt đầu hợp lệ: đúng giờ tròn UTC, nằm trong tương lai.
    private static readonly DateTime Start = DateTime.UtcNow.Date.AddDays(3).AddHours(2);

    private sealed class InlineUnitOfWork : IUnitOfWork
    {
        public Task ExecuteAsync(Func<Task> action, CancellationToken ct) => action();
        public Task<T> ExecuteAsync<T>(Func<Task<T>> action, CancellationToken ct) => action();
    }

    private sealed class Env
    {
        public bool IsLeader = true;
        public bool IsMentorOfGroup = true;
        public bool HasAvailability = true;
        public bool MentorBusy;
        public bool GroupBusy;
        public bool Monitor;
        public Guid? ViewerGroupId;
        public string GroupStatus = "active";
        public List<DateTime> Availability = [];
        public List<MeetingDto> Meetings = [];
        public int Created;
        public int Replaced;
        public int StatusUpdates;
        public int Added;
        public string? RescheduledStatus;
        public readonly List<string> Logged = [];

        public MeetingService Service() => new(
            Stub<IMeetingQueries>.Create(
                ("GetUserNameAsync", _ => "Mentor"),
                ("ListAvailabilityAsync", _ => Availability),
                ("ListMeetingsAsync", _ => Meetings),
                ("GetAsync", a => Meetings.FirstOrDefault(m => m.BookingId == (Guid)a[0]!)),
                ("HasAvailabilityAsync", _ => HasAvailability),
                ("MentorHasActiveMeetingAsync", _ => MentorBusy),
                ("HasActiveMeetingInSlotsAsync", a => Meetings.Any(m => m.Status is "pending" or "confirmed"
                    && ((IReadOnlyCollection<DateTime>)a[1]!).Contains(m.StartUtc))),
                ("GroupHasActiveMeetingAsync", _ => GroupBusy),
                ("GetViewerGroupIdAsync", _ => ViewerGroupId)),
            Stub<IMeetingRepository>.Create(
                ("CreateAsync", _ => { Created++; return Guid.NewGuid(); }),
                ("UpdateStatusAsync", _ => { StatusUpdates++; return null; }),
                ("ReplaceAvailabilityAsync", _ => { Replaced++; return null; }),
                ("AddAvailabilityAsync", a => { Added = ((IReadOnlyCollection<DateTime>)a[1]!).Count; return null; }),
                ("RescheduleAsync", a => { RescheduledStatus = (string)a[2]!; return null; })),
            Stub<IMentorQueries>.Create(("IsActiveMentorAsync", _ => true)),
            Stub<IGroupReadOnlyQueries>.Create(("GetGroupAsync", _ => new GroupDetailDto(GroupId, Guid.NewGuid(), "Nhóm A", null, GroupStatus, 6, null, null, 4, null, null))),
            Stub<IGroupAccessQueries>.Create(
                ("IsLeaderAsync", _ => IsLeader),
                ("IsMentorAsync", _ => IsMentorOfGroup),
                ("CanMonitorAllGroupsAsync", _ => Monitor)),
            Stub<IActivityLogService>.Create(("LogAsync", a => { Logged.Add(((ActivityLogCreateRequest)a[0]!).Action); return null; })),
            new InlineUnitOfWork());

        public MeetingDto Meeting(string status, DateTime start, Guid? groupId = null) => new(
            Guid.NewGuid(), groupId ?? GroupId, "Nhóm A", MentorId, "Mentor", start, start.AddHours(1), "Chủ đề", status, "online", null, "https://meet.example/x", new byte[8]);
    }

    private static CreateMeetingRequest Request(string? link = "https://meet.example/x", DateTime? start = null)
        => new(MentorId, start ?? Start, "Góp ý báo cáo", "online", null, link);

    [Fact]
    public async Task Confirm_rejects_stale_version_before_writing_or_notifying()
    {
        var env = new Env();
        var meeting = env.Meeting("pending", Start);
        env.Meetings.Add(meeting);
        var stale = (byte[])meeting.RowVersion.Clone();
        stale[7]++;

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().ConfirmAsync(meeting.BookingId, MentorId, stale, default));
        Assert.Equal(0, env.StatusUpdates);
        Assert.Empty(env.Logged);
    }

    [Fact]
    public async Task Create_succeeds_and_notifies_mentor()
    {
        var env = new Env();
        await env.Service().CreateAsync(GroupId, LeaderId, Request(), default);

        Assert.Equal(1, env.Created);
        Assert.Equal(["MEETING_REQUESTED"], env.Logged);
    }

    [Fact]
    public async Task Create_rejects_non_leader()
    {
        var env = new Env { IsLeader = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().CreateAsync(GroupId, LeaderId, Request(), default));
        Assert.Equal(0, env.Created);
    }

    [Fact]
    public async Task Create_rejects_mentor_not_in_group()
    {
        var env = new Env { IsMentorOfGroup = false };
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().CreateAsync(GroupId, LeaderId, Request(), default));
    }

    [Theory]
    [InlineData("http://meet.example/x")]
    [InlineData("")]
    [InlineData(null)]
    public async Task Create_rejects_online_meeting_without_https_link(string? link)
    {
        var env = new Env();
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateAsync(GroupId, LeaderId, Request(link), default));
    }

    [Fact]
    public async Task Create_rejects_past_slot()
    {
        var env = new Env();
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateAsync(GroupId, LeaderId, Request(start: DateTime.UtcNow.Date.AddHours(-5)), default));
    }

    [Fact]
    public async Task Create_rejects_closed_group()
    {
        var env = new Env { GroupStatus = "closed" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateAsync(GroupId, LeaderId, Request(), default));
    }

    [Theory]
    [InlineData(false, false, false)]
    [InlineData(true, true, false)]
    [InlineData(true, false, true)]
    public async Task Create_rejects_unavailable_or_busy_slot(bool hasAvailability, bool mentorBusy, bool groupBusy)
    {
        var env = new Env { HasAvailability = hasAvailability, MentorBusy = mentorBusy, GroupBusy = groupBusy };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateAsync(GroupId, LeaderId, Request(), default));
        Assert.Equal(0, env.Created);
    }

    [Fact]
    public async Task Confirm_rejects_other_mentor()
    {
        var env = new Env();
        var meeting = env.Meeting("pending", Start);
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().ConfirmAsync(meeting.BookingId, Guid.NewGuid(), meeting.RowVersion, default));
    }

    [Fact]
    public async Task Confirm_rejects_meeting_that_is_not_pending()
    {
        var env = new Env();
        var meeting = env.Meeting("confirmed", Start);
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().ConfirmAsync(meeting.BookingId, MentorId, meeting.RowVersion, default));
    }

    [Fact]
    public async Task Cancel_rejects_past_meeting()
    {
        var env = new Env();
        var meeting = env.Meeting("confirmed", DateTime.UtcNow.AddHours(-3));
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CancelAsync(meeting.BookingId, MentorId, meeting.RowVersion, default));
    }

    [Fact]
    public async Task Cancel_rejects_user_who_is_neither_mentor_nor_leader()
    {
        var env = new Env { IsLeader = false };
        var meeting = env.Meeting("pending", Start);
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().CancelAsync(meeting.BookingId, Guid.NewGuid(), meeting.RowVersion, default));
    }

    [Fact]
    public async Task SaveAvailability_rejects_removing_a_booked_slot()
    {
        var env = new Env { Availability = [Start] };
        env.Meetings.Add(env.Meeting("pending", Start));
        var req = new SaveAvailabilityRequest(Start.Date, []);
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().SaveAvailabilityAsync(MentorId, req, default));
        Assert.Equal(0, env.Replaced);
    }

    [Theory]
    [InlineData("pending")]
    [InlineData("confirmed")]
    public async Task SaveAvailability_preserves_past_active_booking(string status)
    {
        var past = DateTime.UtcNow.Date.AddDays(-5);
        var env = new Env { Availability = [past] };
        env.Meetings.Add(env.Meeting(status, past));

        await Assert.ThrowsAsync<ConflictException>(() =>
            env.Service().SaveAvailabilityAsync(MentorId, new SaveAvailabilityRequest(past, []), default));
        Assert.Equal(0, env.Replaced);
    }

    [Fact]
    public async Task SaveAvailability_allows_unrelated_edit_in_week_with_a_legacy_missing_slot()
    {
        var env = new Env();
        env.Meetings.Add(env.Meeting("pending", Start));
        await env.Service().SaveAvailabilityAsync(MentorId, new SaveAvailabilityRequest(Start.Date, [Start.AddHours(1)]), default);
        Assert.Equal(1, env.Replaced);
    }

    [Fact]
    public async Task SaveAvailability_rejects_slot_not_on_the_hour()
    {
        var env = new Env();
        var req = new SaveAvailabilityRequest(Start.Date, [Start.AddMinutes(30)]);
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().SaveAvailabilityAsync(MentorId, req, default));
    }

    [Fact]
    public async Task SaveAvailability_rejects_new_slot_in_the_past()
    {
        var env = new Env();
        var past = DateTime.UtcNow.Date.AddHours(-30);
        var req = new SaveAvailabilityRequest(past.Date, [past]);
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().SaveAvailabilityAsync(MentorId, req, default));
    }

    [Fact]
    public async Task SaveAvailability_saves_valid_week()
    {
        var env = new Env();
        await env.Service().SaveAvailabilityAsync(MentorId, new SaveAvailabilityRequest(Start.Date, [Start, Start.AddHours(1)]), default);
        Assert.Equal(1, env.Replaced);
    }

    [Fact]
    public async Task Week_shows_other_group_slot_as_booked_without_details()
    {
        var otherGroup = Guid.NewGuid();
        var env = new Env { ViewerGroupId = GroupId, Availability = [Start, Start.AddHours(1)] };
        env.Meetings.Add(env.Meeting("confirmed", Start, otherGroup));
        env.Meetings.Add(env.Meeting("pending", Start.AddHours(1), GroupId));

        var week = await env.Service().GetMentorWeekAsync(MentorId, LeaderId, Start.Date, default);

        Assert.Equal("group", week.ViewerRole);
        Assert.Equal(["booked", "mine"], week.Slots.Select(s => s.State));
        Assert.All(week.Meetings, m => Assert.Equal(GroupId, m.GroupId));
    }

    [Fact]
    public async Task Week_forbids_user_without_relation_to_mentor()
    {
        var env = new Env();
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().GetMentorWeekAsync(MentorId, LeaderId, Start.Date, default));
    }

    [Fact]
    public async Task Week_lets_monitor_observe_active_meetings()
    {
        var env = new Env { Monitor = true, Availability = [Start] };
        env.Meetings.Add(env.Meeting("pending", Start, Guid.NewGuid()));

        var week = await env.Service().GetMentorWeekAsync(MentorId, LeaderId, Start.Date, default);

        Assert.Equal("observer", week.ViewerRole);
        Assert.Single(week.Meetings);
    }

    [Fact]
    public async Task Week_lets_mentor_see_every_active_meeting()
    {
        var env = new Env { Availability = [Start] };
        env.Meetings.Add(env.Meeting("pending", Start, Guid.NewGuid()));
        env.Meetings.Add(env.Meeting("cancelled", Start.AddHours(1)));

        var week = await env.Service().GetMentorWeekAsync(MentorId, MentorId, Start.Date, default);

        Assert.Equal("mentor", week.ViewerRole);
        Assert.Single(week.Meetings);
    }

    private static readonly DateTime NewStart = Start.AddDays(1);

    [Fact]
    public async Task Repeat_adds_the_source_week_to_every_following_week()
    {
        var env = new Env { Availability = [Start] };
        var added = await env.Service().RepeatAvailabilityAsync(MentorId, new RepeatAvailabilityRequest(Start.Date, 4), default);

        Assert.Equal(4, added);
        Assert.Equal(4, env.Added);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(13)]
    public async Task Repeat_rejects_weeks_out_of_range(int weeks)
    {
        var env = new Env { Availability = [Start] };
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().RepeatAvailabilityAsync(MentorId, new RepeatAvailabilityRequest(Start.Date, weeks), default));
    }

    [Fact]
    public async Task Repeat_rejects_empty_source_week()
    {
        var env = new Env();
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().RepeatAvailabilityAsync(MentorId, new RepeatAvailabilityRequest(Start.Date, 2), default));
        Assert.Equal(0, env.Added);
    }

    [Fact]
    public async Task Reschedule_by_leader_needs_the_mentor_to_confirm_again()
    {
        var env = new Env();
        var meeting = env.Meeting("confirmed", Start);
        env.Meetings.Add(meeting);
        await env.Service().RescheduleAsync(meeting.BookingId, LeaderId, new RescheduleMeetingRequest(NewStart, meeting.RowVersion), default);

        Assert.Equal("pending", env.RescheduledStatus);
        Assert.Equal(["MEETING_RESCHEDULED"], env.Logged);
    }

    [Fact]
    public async Task Reschedule_by_mentor_keeps_the_meeting_confirmed()
    {
        var env = new Env { IsLeader = false };
        var meeting = env.Meeting("pending", Start);
        env.Meetings.Add(meeting);
        await env.Service().RescheduleAsync(meeting.BookingId, MentorId, new RescheduleMeetingRequest(NewStart, meeting.RowVersion), default);

        Assert.Equal("confirmed", env.RescheduledStatus);
    }

    [Fact]
    public async Task Reschedule_rejects_user_who_is_neither_mentor_nor_leader()
    {
        var env = new Env { IsLeader = false };
        var meeting = env.Meeting("confirmed", Start);
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<ForbiddenException>(() => env.Service().RescheduleAsync(meeting.BookingId, Guid.NewGuid(), new RescheduleMeetingRequest(NewStart, meeting.RowVersion), default));
    }

    [Fact]
    public async Task Reschedule_rejects_past_and_same_time()
    {
        var env = new Env();
        var meeting = env.Meeting("confirmed", Start);
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().RescheduleAsync(meeting.BookingId, LeaderId, new RescheduleMeetingRequest(DateTime.UtcNow.AddDays(-1), meeting.RowVersion), default));
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().RescheduleAsync(meeting.BookingId, LeaderId, new RescheduleMeetingRequest(Start, meeting.RowVersion), default));
    }

    [Theory]
    [InlineData(false, false, false)]
    [InlineData(true, true, false)]
    [InlineData(true, false, true)]
    public async Task Reschedule_rejects_unavailable_or_busy_slot(bool hasAvailability, bool mentorBusy, bool groupBusy)
    {
        var env = new Env { HasAvailability = hasAvailability, MentorBusy = mentorBusy, GroupBusy = groupBusy };
        var meeting = env.Meeting("confirmed", Start);
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().RescheduleAsync(meeting.BookingId, LeaderId, new RescheduleMeetingRequest(NewStart, meeting.RowVersion), default));
        Assert.Null(env.RescheduledStatus);
    }

    [Fact]
    public async Task Reschedule_rejects_meeting_that_already_ended()
    {
        var env = new Env();
        var meeting = env.Meeting("confirmed", DateTime.UtcNow.AddDays(-2));
        env.Meetings.Add(meeting);
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().RescheduleAsync(meeting.BookingId, LeaderId, new RescheduleMeetingRequest(NewStart, meeting.RowVersion), default));
    }
}
