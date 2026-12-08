using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Meetings.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MeetingQueries(AppDbContext db) : IMeetingQueries
{
    private const int UpcomingLimit = 20;
    private static readonly string[] ActiveStatuses = ["pending", "confirmed"];

    public Task<string?> GetUserNameAsync(Guid userId, CancellationToken ct)
        => db.Users.AsNoTracking().Where(u => u.UserId == userId).Select(u => u.DisplayName).FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<DateTime>> ListAvailabilityAsync(Guid mentorId, DateTime from, DateTime to, CancellationToken ct)
        => await db.MentorAvailabilities.AsNoTracking()
            .Where(a => a.MentorId == mentorId && a.StartUtc >= from && a.StartUtc < to)
            .OrderBy(a => a.StartUtc).Select(a => a.StartUtc).ToListAsync(ct);

    public async Task<IReadOnlyList<MeetingDto>> ListMeetingsAsync(Guid mentorId, DateTime from, DateTime to, CancellationToken ct)
        => await Dtos(db.MeetingBookings.AsNoTracking().Where(m => m.MentorId == mentorId && m.StartUtc >= from && m.StartUtc < to).OrderBy(m => m.StartUtc))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<MeetingDto>> ListUpcomingAsync(Guid userId, DateTime now, CancellationToken ct)
        => await Dtos(db.MeetingBookings.AsNoTracking()
                .Where(m => ActiveStatuses.Contains(m.Status) && m.EndUtc > now
                    && (m.MentorId == userId || m.Group.GroupMembers.Any(g => g.UserId == userId && (g.Status == "member" || g.Status == "leader"))))
                .OrderBy(m => m.StartUtc).Take(UpcomingLimit))
            .ToListAsync(ct);

    public Task<MeetingDto?> GetAsync(Guid bookingId, CancellationToken ct)
        => Dtos(db.MeetingBookings.AsNoTracking().Where(m => m.BookingId == bookingId)).FirstOrDefaultAsync(ct)!;

    public Task<bool> HasAvailabilityAsync(Guid mentorId, DateTime startUtc, CancellationToken ct)
        => db.MentorAvailabilities.AsNoTracking().AnyAsync(a => a.MentorId == mentorId && a.StartUtc == startUtc, ct);

    public Task<bool> MentorHasActiveMeetingAsync(Guid mentorId, DateTime startUtc, CancellationToken ct)
        => db.MeetingBookings.AsNoTracking().AnyAsync(m => m.MentorId == mentorId && m.StartUtc == startUtc && ActiveStatuses.Contains(m.Status), ct);

    public Task<bool> HasActiveMeetingInSlotsAsync(Guid mentorId, IReadOnlyCollection<DateTime> starts, CancellationToken ct)
        => db.MeetingBookings.AnyAsync(m => m.MentorId == mentorId && starts.Contains(m.StartUtc)
            && ActiveStatuses.Contains(m.Status), ct);

    public Task<bool> GroupHasActiveMeetingAsync(Guid groupId, DateTime startUtc, CancellationToken ct)
        => db.MeetingBookings.AsNoTracking().AnyAsync(m => m.GroupId == groupId && m.StartUtc == startUtc && ActiveStatuses.Contains(m.Status), ct);

    public Task<Guid?> GetViewerGroupIdAsync(Guid mentorId, Guid userId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking()
            .Where(member => member.UserId == userId && (member.Status == "member" || member.Status == "leader")
                && member.Group.Status != "closed" && member.Group.Mentors.Any(mentor => mentor.UserId == mentorId))
            .Select(member => (Guid?)member.GroupId).FirstOrDefaultAsync(ct);

    private static IQueryable<MeetingDto> Dtos(IQueryable<MeetingBooking> source)
        => source.Select(m => new MeetingDto(m.BookingId, m.GroupId, m.Group.Name, m.MentorId, m.Mentor.DisplayName,
            m.StartUtc, m.EndUtc, m.Topic, m.Status, m.MeetingType, m.Location, m.MeetingLink, m.RowVersion));
}
