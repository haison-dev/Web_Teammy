using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Meetings.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MeetingRepository(AppDbContext db) : IMeetingRepository
{
    public async Task ReplaceAvailabilityAsync(Guid mentorId, DateTime from, DateTime to, IReadOnlyCollection<DateTime> starts, CancellationToken ct)
    {
        var current = await db.MentorAvailabilities.Where(a => a.MentorId == mentorId && a.StartUtc >= from && a.StartUtc < to).ToListAsync(ct);
        db.MentorAvailabilities.RemoveRange(current.Where(a => !starts.Contains(a.StartUtc)));

        var kept = current.Select(a => a.StartUtc).ToHashSet();
        db.MentorAvailabilities.AddRange(starts.Where(s => !kept.Contains(s))
            .Select(s => new MentorAvailability { MentorId = mentorId, StartUtc = s }));
        await db.SaveChangesAsync(ct);
    }

    public async Task<Guid> CreateAsync(MeetingCreateModel model, CancellationToken ct)
    {
        var entity = new MeetingBooking
        {
            GroupId = model.GroupId,
            MentorId = model.MentorId,
            StartUtc = model.StartUtc,
            EndUtc = model.StartUtc.AddHours(1),
            Topic = model.Topic,
            Status = "pending",
            MeetingType = model.MeetingType,
            Location = model.Location,
            MeetingLink = model.MeetingLink
        };
        db.MeetingBookings.Add(entity);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex) when (ex.Violates(AppDbContext.ActiveGroupMeetingIndex))
        {
            throw new ConflictException("Nhóm đã có lịch hẹn khác ở khung giờ này.", ex);
        }
        catch (DuplicateKeyException)
        {
            // Hai nhóm bấm đặt cùng lúc: index duy nhất chỉ cho một nhóm giữ được khung giờ.
            throw new ConflictException("Khung giờ vừa được đặt, vui lòng chọn khung giờ khác.");
        }
        return entity.BookingId;
    }

    public async Task AddAvailabilityAsync(Guid mentorId, IReadOnlyCollection<DateTime> starts, CancellationToken ct)
    {
        db.MentorAvailabilities.AddRange(starts.Select(s => new MentorAvailability { MentorId = mentorId, StartUtc = s }));
        await db.SaveChangesAsync(ct);
    }

    public async Task RescheduleAsync(Guid bookingId, DateTime startUtc, string status, CancellationToken ct)
    {
        var entity = await Find(bookingId, ct);
        entity.StartUtc = startUtc;
        entity.EndUtc = startUtc.AddHours(1);
        entity.Status = status;
        entity.UpdatedAt = DateTime.UtcNow;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex) when (ex.Violates(AppDbContext.ActiveGroupMeetingIndex))
        {
            throw new ConflictException("Nhóm đã có lịch hẹn khác ở khung giờ này.", ex);
        }
        catch (DuplicateKeyException)
        {
            // Hai bên dời lịch vào cùng một giờ cùng lúc: index duy nhất chỉ cho một lịch giữ được khung giờ.
            throw new ConflictException("Khung giờ vừa được đặt, vui lòng chọn khung giờ khác.");
        }
    }

    public async Task UpdateStatusAsync(Guid bookingId, string status, CancellationToken ct)
    {
        var entity = await Find(bookingId, ct);
        entity.Status = status;
        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task UpdateDetailsAsync(Guid bookingId, string topic, string meetingType, string? location, string? meetingLink, CancellationToken ct)
    {
        var entity = await Find(bookingId, ct);
        entity.Topic = topic;
        entity.MeetingType = meetingType;
        entity.Location = location;
        entity.MeetingLink = meetingLink;
        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    private async Task<MeetingBooking> Find(Guid bookingId, CancellationToken ct)
        => await db.MeetingBookings.FirstOrDefaultAsync(m => m.BookingId == bookingId, ct)
           ?? throw new NotFoundException("Không tìm thấy lịch hẹn.");
}
