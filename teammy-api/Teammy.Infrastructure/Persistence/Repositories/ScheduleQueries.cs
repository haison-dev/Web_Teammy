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
        => await Slots(db.ScheduleSessions.AsNoTracking().Where(s => s.Milestone.SemesterId == semesterId
            && !s.IsTimeTbd && s.StartUtc < to && from < s.EndUtc)).ToListAsync(ct);

    public async Task<IReadOnlyList<ScheduleSlotRow>> ListGroupSlotsAsync(Guid milestoneId, Guid groupId, CancellationToken ct)
        => await Slots(db.ScheduleSessions.AsNoTracking().Where(s => s.MilestoneId == milestoneId && s.GroupId == groupId)).ToListAsync(ct);

    public async Task<IReadOnlyList<ScheduleSlotRow>> ListGroupSlotsForImportAsync(Guid milestoneId, Guid[] groupIds, CancellationToken ct)
        => await Slots(db.ScheduleSessions.AsNoTracking().Where(s => s.MilestoneId == milestoneId && groupIds.Contains(s.GroupId))).ToListAsync(ct);

    public Task<bool> HasDeliverablesAsync(Guid milestoneId, CancellationToken ct)
        => db.DeliverableRequirements.AnyAsync(r => r.MilestoneId == milestoneId, ct);

    public async Task<(DateTime FirstStartUtc, DateTime LastStartUtc)?> GetSessionRangeAsync(Guid milestoneId, CancellationToken ct)
    {
        var range = await db.ScheduleSessions.AsNoTracking().Where(s => s.MilestoneId == milestoneId)
            .GroupBy(s => s.MilestoneId)
            .Select(g => new { First = g.Min(s => s.StartUtc), Last = g.Max(s => s.StartUtc) })
            .FirstOrDefaultAsync(ct);
        return range is null ? null : (range.First, range.Last);
    }

    private sealed record ImportKey(string Input, Guid Id);

    public Task<Dictionary<string, Guid>> GetImportGroupIdsAsync(Guid semesterId, string[] names, CancellationToken ct)
        => db.Database.SqlQuery<ImportKey>($"""
            SELECT k.value AS Input, g.group_id AS Id
            FROM OPENJSON({System.Text.Json.JsonSerializer.Serialize(names)}) k
            JOIN teammy.groups g ON g.semester_id = {semesterId} AND g.name = k.value
            """).ToDictionaryAsync(x => x.Input, x => x.Id, ct);

    public Task<Dictionary<string, Guid>> GetImportUserIdsAsync(string[] emails, CancellationToken ct)
        => db.Database.SqlQuery<ImportKey>($"""
            SELECT k.value AS Input, u.user_id AS Id
            FROM OPENJSON({System.Text.Json.JsonSerializer.Serialize(emails)}) k
            CROSS APPLY (SELECT TOP (1) user_id FROM teammy.users WHERE LOWER(email) = k.value ORDER BY user_id) u
            """).ToDictionaryAsync(x => x.Input, x => x.Id, ct);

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
                s.Lecturers.OrderBy(l => l.Lecturer.DisplayName).Select(l => new ScheduleLecturerDto(l.LecturerId, l.Lecturer.DisplayName)).ToList(), s.IsTimeTbd));

    private static IQueryable<ScheduleSlotRow> Slots(IQueryable<ScheduleSession> source)
        => source.Select(s => new ScheduleSlotRow(s.SessionId, s.MilestoneId, s.GroupId, s.StartUtc, s.EndUtc, s.Room,
            s.Lecturers.Select(l => l.LecturerId).ToList()));
}
