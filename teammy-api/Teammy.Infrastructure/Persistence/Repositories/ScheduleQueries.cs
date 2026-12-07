using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Schedule.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ScheduleQueries(AppDbContext db) : IScheduleQueries
{
    public async Task<IReadOnlyList<ScheduleMilestoneDto>> ListMilestonesAsync(Guid semesterId, CancellationToken ct)
        => await Milestones(db.ScheduleMilestones.AsNoTracking().Where(m => m.SemesterId == semesterId).OrderBy(m => m.SortOrder).ThenBy(m => m.StartDate))
            .ToListAsync(ct);

    public Task<ScheduleMilestoneDto?> GetMilestoneAsync(Guid milestoneId, CancellationToken ct)
        => Milestones(db.ScheduleMilestones.AsNoTracking().Where(m => m.MilestoneId == milestoneId)).FirstOrDefaultAsync(ct)!;

    public async Task<IReadOnlyList<ScheduleSessionDto>> ListSessionsAsync(Guid semesterId, CancellationToken ct)
        => await Sessions(db.ScheduleSessions.AsNoTracking().Where(s => s.Milestone.SemesterId == semesterId)).ToListAsync(ct);

    public async Task<IReadOnlyList<ScheduleSessionDto>> ListSessionsForUserAsync(Guid semesterId, Guid userId, CancellationToken ct)
        => await Sessions(db.ScheduleSessions.AsNoTracking().Where(s => s.Milestone.SemesterId == semesterId
                && (s.Group.GroupMembers.Any(m => m.UserId == userId && (m.Status == "member" || m.Status == "leader"))
                    || s.Group.Mentors.Any(m => m.UserId == userId)
                    || s.Lecturers.Any(l => l.LecturerId == userId))))
            .ToListAsync(ct);

    public Task<ScheduleSessionDto?> GetSessionAsync(Guid sessionId, CancellationToken ct)
        => Sessions(db.ScheduleSessions.AsNoTracking().Where(s => s.SessionId == sessionId)).FirstOrDefaultAsync(ct)!;

    public async Task<IReadOnlyList<ScheduleSlotRow>> ListOverlappingAsync(Guid semesterId, DateTime from, DateTime to, CancellationToken ct)
        => await Slots(db.ScheduleSessions.AsNoTracking().Where(s => s.Milestone.SemesterId == semesterId && s.StartUtc < to && from < s.EndUtc)).ToListAsync(ct);

    public async Task<IReadOnlyList<ScheduleSlotRow>> ListGroupSlotsAsync(Guid milestoneId, Guid groupId, CancellationToken ct)
        => await Slots(db.ScheduleSessions.AsNoTracking().Where(s => s.MilestoneId == milestoneId && s.GroupId == groupId)).ToListAsync(ct);

    public async Task<(DateTime FirstStartUtc, DateTime LastStartUtc)?> GetSessionRangeAsync(Guid milestoneId, CancellationToken ct)
    {
        var range = await db.ScheduleSessions.AsNoTracking().Where(s => s.MilestoneId == milestoneId)
            .GroupBy(s => s.MilestoneId)
            .Select(g => new { First = g.Min(s => s.StartUtc), Last = g.Max(s => s.StartUtc) })
            .FirstOrDefaultAsync(ct);
        return range is null ? null : (range.First, range.Last);
    }

    public Task<Guid?> GetGroupIdByNameAsync(Guid semesterId, string name, CancellationToken ct)
        => db.Groups.AsNoTracking().Where(g => g.SemesterId == semesterId && g.Name == name).Select(g => (Guid?)g.GroupId).FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<ScheduleGroupOptionDto>> ListGroupOptionsAsync(Guid semesterId, CancellationToken ct)
        => await db.Groups.AsNoTracking().Where(g => g.SemesterId == semesterId && g.Status != "closed")
            .OrderBy(g => g.Name).Select(g => new ScheduleGroupOptionDto(g.GroupId, g.Name)).ToListAsync(ct);

    private static IQueryable<ScheduleMilestoneDto> Milestones(IQueryable<ScheduleMilestone> source)
        => source.Select(m => new ScheduleMilestoneDto(m.MilestoneId, m.SemesterId, m.Name, m.Kind, m.SortOrder, m.Description,
            m.StartDate, m.EndDate, m.Sessions.Count));

    private static IQueryable<ScheduleSessionDto> Sessions(IQueryable<ScheduleSession> source)
        => source.OrderBy(s => s.StartUtc).ThenBy(s => s.Room)
            .Select(s => new ScheduleSessionDto(s.SessionId, s.MilestoneId, s.Milestone.Name, s.Milestone.Kind, s.GroupId, s.Group.Name,
                s.StartUtc, s.EndUtc, s.Room, s.Note,
                s.Lecturers.OrderBy(l => l.Lecturer.DisplayName).Select(l => new ScheduleLecturerDto(l.LecturerId, l.Lecturer.DisplayName)).ToList()));

    private static IQueryable<ScheduleSlotRow> Slots(IQueryable<ScheduleSession> source)
        => source.Select(s => new ScheduleSlotRow(s.SessionId, s.MilestoneId, s.GroupId, s.StartUtc, s.EndUtc, s.Room,
            s.Lecturers.Select(l => l.LecturerId).ToList()));
}
