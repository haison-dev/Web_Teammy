using Microsoft.Extensions.Logging.Abstractions;
using ClosedXML.Excel;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Schedule.Dtos;
using Teammy.Application.Schedule.Services;
using Teammy.Application.Semesters.Dtos;
using Teammy.Domain.Semesters;
using Teammy.Infrastructure.Excel;
using Teammy.Tests.Meetings;

namespace Teammy.Tests.Schedule;

public sealed class ScheduleServiceTests
{
    private static readonly Guid SemesterId = Guid.NewGuid();
    private static readonly Guid MilestoneId = Guid.NewGuid();
    private static readonly Guid GroupId = Guid.NewGuid();
    private static readonly Guid MemberId = Guid.NewGuid();
    private static readonly Guid LecturerA = Guid.NewGuid();
    private static readonly Guid LecturerB = Guid.NewGuid();
    private static readonly Guid ActorId = Guid.NewGuid();
    private static readonly DateOnly Day = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10));

    private sealed class InlineUnitOfWork : IUnitOfWork
    {
        public Task ExecuteAsync(Func<Task> action, CancellationToken ct) => action();
        public Task<T> ExecuteAsync<T>(Func<Task<T>> action, CancellationToken ct) => action();
    }

    private sealed class Env
    {
        public string Kind = "review";
        public Guid GroupSemesterId = SemesterId;
        public string GroupStatus = "active";
        public bool FailNotification;
        public Action? OnLock;
        public ScheduleSessionDto? CurrentSession;
        public (DateTime, DateTime)? SessionRange;
        public readonly List<ScheduleSlotRow> Existing = [];
        public readonly List<ScheduleSessionModel> Created = [];
        public readonly List<ActivityLogCreateRequest> Logged = [];
        public bool Deleted;

        private ScheduleMilestoneDto Milestone => new(MilestoneId, SemesterId, "Review 1", Kind, 1, null, Day.AddDays(-2), Day.AddDays(2), Existing.Count);

        public ScheduleService Service() => new(
            Stub<IScheduleQueries>.Create(
                ("GetMilestoneAsync", _ => Milestone),
                ("GetSessionAsync", _ => CurrentSession),
                ("GetImportGroupIdsAsync", a => ((string[])a[1]!).ToDictionary(k => k, _ => GroupId)),
                ("ListGroupSlotsForImportAsync", a => (IReadOnlyList<ScheduleSlotRow>)Existing
                    .Where(s => s.MilestoneId == (Guid)a[0]! && ((Guid[])a[1]!).Contains(s.GroupId)).ToList()),
                ("GetImportUserIdsAsync", a => ((string[])a[0]!).ToDictionary(k => k, _ => LecturerA)),
                ("GetSessionRangeAsync", _ => SessionRange),
                ("HasDeliverablesAsync", _ => false),
                ("ListOverlappingAsync", a => (IReadOnlyList<ScheduleSlotRow>)Existing
                    .Where(s => s.StartUtc < (DateTime)a[2]! && (DateTime)a[1]! < s.EndUtc).ToList()),
                ("ListGroupSlotsAsync", a => (IReadOnlyList<ScheduleSlotRow>)Existing.Where(s => s.GroupId == (Guid)a[1]!).ToList())),
            Stub<IScheduleRepository>.Create(
                ("CreateSessionAsync", a => { Created.Add((ScheduleSessionModel)a[0]!); return Guid.NewGuid(); }),
                ("UpdateSessionAsync", a => { Created.Add((ScheduleSessionModel)a[1]!); return null; }),
                ("DeleteMilestoneAsync", _ => { Deleted = true; return null; })),
            Stub<ISemesterReadOnlyQueries>.Create(("GetByIdAsync", _ =>
                new SemesterDetailDto(SemesterId, "SPRING", 2027, Day.AddDays(-60), Day.AddDays(60), true, default(SemesterPhase), null))),
            Stub<ISemesterRepository>.Create(("LockAsync", _ => { OnLock?.Invoke(); return true; })),
            Stub<IGroupReadOnlyQueries>.Create(("GetGroupAsync", a => (Guid)a[0]! == GroupId
                ? new GroupDetailDto(GroupId, GroupSemesterId, "Nhóm A", null, GroupStatus, 6, null, null, 4, null, null)
                : new GroupDetailDto((Guid)a[0]!, SemesterId, "Nhóm B", null, "active", 6, null, null, 4, null, null))),
            Stub<IGroupAccessQueries>.Create(("ListParticipantUserIdsAsync", _ => (IReadOnlyList<Guid>)[MemberId])),
            Stub<IMentorQueries>.Create(("IsActiveMentorAsync", a => (Guid)a[0]! == LecturerA || (Guid)a[0]! == LecturerB)),
            new SpreadsheetService(),
            new InlineUnitOfWork(),
            Stub<IActivityLogService>.Create(("LogAsync", a =>
            {
                if (FailNotification) throw new IOException("Không ghi được thông báo.");
                Logged.Add((ActivityLogCreateRequest)a[0]!);
                return null;
            })),
            NullLogger<ScheduleService>.Instance);
    }

    private static DateTime At(int hour, int minute = 0) => VietnamTime.ToUtc(Day, new TimeOnly(hour, minute));

    private static ScheduleSessionRequest Session(params Guid[] lecturers)
        => new(GroupId, At(8), At(9), "P.301", null, lecturers);

    private static ScheduleSlotRow Slot(int hour, string room, Guid group, params Guid[] lecturers)
        => new(Guid.NewGuid(), MilestoneId, group, At(hour), At(hour + 1), room, lecturers);

    [Fact]
    public void Vietnam_time_converts_local_day_to_utc()
    {
        Assert.Equal(new DateTime(2027, 3, 14, 17, 0, 0, DateTimeKind.Utc), VietnamTime.ToUtc(new DateOnly(2027, 3, 15), TimeOnly.MinValue));
        Assert.Equal(new DateOnly(2027, 3, 15), VietnamTime.DateOf(new DateTime(2027, 3, 14, 17, 0, 0, DateTimeKind.Utc)));
    }

    [Fact]
    public async Task Create_review_session_notifies_group_and_lecturers()
    {
        var env = new Env();
        var saved = await env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default);

        Assert.Empty(saved.Warnings);
        Assert.Single(env.Created);
        Assert.Equal([MemberId, LecturerA], env.Logged.Single().NotifyUserIds);
    }

    [Fact]
    public async Task Create_rejects_room_already_used_at_overlapping_time()
    {
        var env = new Env();
        env.Existing.Add(Slot(8, "p.301", Guid.NewGuid(), LecturerB));
        var request = new ScheduleSessionRequest(GroupId, At(8, 30), At(9, 30), "P.301", null, [LecturerA]);

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, request, default));
        Assert.Empty(env.Created);
    }

    [Fact]
    public async Task Create_allows_back_to_back_sessions_in_the_same_room()
    {
        var env = new Env();
        env.Existing.Add(Slot(7, "P.301", Guid.NewGuid(), LecturerB));

        await env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default);
        Assert.Single(env.Created);
    }

    [Fact]
    public async Task Create_rejects_lecturer_in_another_session_at_the_same_time()
    {
        var env = new Env();
        env.Existing.Add(Slot(8, "P.302", Guid.NewGuid(), LecturerA));

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default));
    }

    [Fact]
    public async Task Create_rejects_group_with_another_session_at_the_same_time()
    {
        var env = new Env();
        env.Existing.Add(Slot(8, "P.302", GroupId, LecturerB));

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default));
    }

    [Fact]
    public async Task Create_warns_when_group_meets_the_same_lecturer_again_in_the_milestone()
    {
        var env = new Env();
        env.Existing.Add(Slot(13, "P.302", GroupId, LecturerA));

        var saved = await env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default);
        Assert.Single(saved.Warnings);
        Assert.Single(env.Created);
    }

    [Fact]
    public async Task Review_session_needs_a_lecturer()
    {
        var env = new Env();
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(), default));
    }

    [Fact]
    public async Task Review_session_rejects_user_who_is_not_a_lecturer()
    {
        var env = new Env();
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(MemberId), default));
    }

    [Fact]
    public async Task Defense_session_does_not_store_lecturers()
    {
        var env = new Env { Kind = "defense" };
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default));

        await env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(), default);
        Assert.Empty(env.Created.Single().LecturerIds);
        Assert.Equal([MemberId], env.Logged.Single().NotifyUserIds);
    }

    [Fact]
    public async Task Create_revalidates_milestone_kind_after_locking()
    {
        var env = new Env();
        env.OnLock = () => env.Kind = "defense";

        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default));
        Assert.Empty(env.Created);
    }

    [Fact]
    public async Task Defense_rejects_a_second_session_for_the_group_at_a_different_time()
    {
        var env = new Env { Kind = "defense" };
        env.Existing.Add(Slot(14, "P.302", GroupId));

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(), default));
        Assert.Empty(env.Created);
    }

    [Fact]
    public async Task Defense_accepts_date_only_without_claiming_the_room_all_day()
    {
        var env = new Env { Kind = "defense" };
        env.Existing.Add(Slot(8, "P.301", Guid.NewGuid(), LecturerA));
        var request = Session() with { Date = Day, StartUtc = null, EndUtc = null };

        await env.Service().CreateSessionAsync(MilestoneId, ActorId, request, default);

        var session = Assert.Single(env.Created);
        Assert.True(session.IsTimeTbd);
        Assert.Equal(At(0), session.StartUtc);
        Assert.Equal(At(0).AddDays(1), session.EndUtc);
        Assert.Contains("chưa công bố giờ", env.Logged.Single().Message);
    }

    [Fact]
    public async Task Update_defense_can_publish_a_time_for_the_existing_session()
    {
        var env = new Env { Kind = "defense" };
        var slot = Slot(0, "P.301", GroupId) with { EndUtc = At(0).AddDays(1) };
        env.Existing.Add(slot);
        env.CurrentSession = new ScheduleSessionDto(slot.SessionId, MilestoneId, "Bảo vệ", "defense", GroupId,
            "Nhóm A", slot.StartUtc, slot.EndUtc, slot.Room, null, [], IsTimeTbd: true);

        var saved = await env.Service().UpdateSessionAsync(slot.SessionId, ActorId, Session(), default);

        Assert.Equal(slot.SessionId, saved.SessionId);
        Assert.False(Assert.Single(env.Created).IsTimeTbd);
    }

    [Fact]
    public async Task Import_accepts_excel_date_and_time_cells()
    {
        var env = new Env();
        using var workbook = new XLWorkbook(new MemoryStream(env.Service().SessionTemplate()));
        var sheet = workbook.Worksheet(1);
        sheet.Cell("B2").Value = Day.ToDateTime(TimeOnly.MinValue);
        sheet.Cell("B2").Style.DateFormat.Format = "yyyy-MM-dd";
        sheet.Cell("C2").Value = TimeSpan.FromHours(9);
        sheet.Cell("C2").Style.DateFormat.Format = "hh:mm";
        sheet.Cell("D2").Value = 0.4375;
        using var content = new MemoryStream();
        workbook.SaveAs(content);
        content.Position = 0;

        var imported = await env.Service().ImportSessionsAsync(MilestoneId, ActorId, content, default);

        Assert.Equal(1, imported.Count);
        var session = Assert.Single(env.Created);
        Assert.Equal(At(9), session.StartUtc);
        Assert.Equal(At(10, 30), session.EndUtc);
    }

    [Fact]
    public async Task Create_rejects_session_outside_milestone_dates()
    {
        var env = new Env();
        var day = Day.AddDays(5);
        var request = new ScheduleSessionRequest(GroupId, VietnamTime.ToUtc(day, new TimeOnly(8, 0)), VietnamTime.ToUtc(day, new TimeOnly(9, 0)), "P.301", null, [LecturerA]);

        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, request, default));
    }

    [Fact]
    public async Task Create_rejects_session_spanning_two_days()
    {
        var env = new Env();
        var request = new ScheduleSessionRequest(GroupId, At(23), At(23).AddHours(2), "P.301", null, [LecturerA]);

        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, request, default));
    }

    [Fact]
    public async Task Create_rejects_group_from_another_semester()
    {
        var env = new Env { GroupSemesterId = Guid.NewGuid() };
        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default));
    }

    [Fact]
    public async Task Create_rejects_closed_group()
    {
        var env = new Env { GroupStatus = "closed" };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default));
    }

    [Fact]
    public async Task Create_succeeds_when_notification_fails()
    {
        var env = new Env { FailNotification = true };
        await env.Service().CreateSessionAsync(MilestoneId, ActorId, Session(LecturerA), default);
        Assert.Single(env.Created);
    }

    [Fact]
    public async Task Update_milestone_cannot_change_kind_once_sessions_exist()
    {
        var env = new Env { SessionRange = (At(8), At(8)) };
        var request = new ScheduleMilestoneRequest("Review 1", "defense", 1, null, Day.AddDays(-2), Day.AddDays(2));

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().UpdateMilestoneAsync(MilestoneId, request, default));
    }

    [Fact]
    public async Task Update_milestone_must_keep_existing_sessions_inside_its_dates()
    {
        var env = new Env { SessionRange = (At(8), At(8)) };
        var request = new ScheduleMilestoneRequest("Review 1", "review", 1, null, Day.AddDays(1), Day.AddDays(2));

        await Assert.ThrowsAsync<ConflictException>(() => env.Service().UpdateMilestoneAsync(MilestoneId, request, default));
    }

    [Fact]
    public async Task Delete_milestone_with_sessions_is_rejected()
    {
        var env = new Env { SessionRange = (At(8), At(8)) };
        await Assert.ThrowsAsync<ConflictException>(() => env.Service().DeleteMilestoneAsync(MilestoneId, default));
        Assert.False(env.Deleted);
    }

    [Fact]
    public async Task Milestone_must_be_inside_the_semester()
    {
        var env = new Env();
        var request = new ScheduleMilestoneRequest("Bảo vệ", "defense", 3, null, Day.AddDays(50), Day.AddDays(70));

        await Assert.ThrowsAsync<BadRequestException>(() => env.Service().CreateMilestoneAsync(SemesterId, request, default));
    }
}
