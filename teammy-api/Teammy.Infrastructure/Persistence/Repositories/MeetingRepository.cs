using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Meetings.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MeetingRepository(AppDbContext db) : IMeetingRepository
{
    public async Task LockMentorScheduleAsync(Guid mentorId, CancellationToken ct)
    {
        if (!await db.Database.SqlQuery<Guid>(
            $"SELECT user_id AS [Value] FROM teammy.users WITH (UPDLOCK, HOLDLOCK) WHERE user_id = {mentorId}").AnyAsync(ct))
            throw new NotFoundException("Không tìm thấy mentor.");
    }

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

    public async Task RescheduleAsync(Guid bookingId, DateTime startUtc, string status, byte[] rowVersion, CancellationToken ct)
    {
        var entity = await FindForUpdateAsync(bookingId, rowVersion, ct);
        entity.StartUtc = startUtc;
        entity.EndUtc = startUtc.AddHours(1);
        entity.Status = status;
        entity.UpdatedAt = DateTime.UtcNow;
        try
        {
            await SaveBookingAsync(ct);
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

    public async Task UpdateStatusAsync(Guid bookingId, string status, byte[] rowVersion, CancellationToken ct)
    {
        var entity = await FindForUpdateAsync(bookingId, rowVersion, ct);
        entity.Status = status;
        entity.UpdatedAt = DateTime.UtcNow;
        await SaveBookingAsync(ct);
    }

    public async Task UpdateDetailsAsync(Guid bookingId, string topic, string meetingType, string? location, string? meetingLink, byte[] rowVersion, CancellationToken ct)
    {
        var entity = await FindForUpdateAsync(bookingId, rowVersion, ct);
        entity.Topic = topic;
        entity.MeetingType = meetingType;
        entity.Location = location;
        entity.MeetingLink = meetingLink;
        entity.UpdatedAt = DateTime.UtcNow;
        await SaveBookingAsync(ct);
    }

    private async Task<MeetingBooking> FindForUpdateAsync(Guid bookingId, byte[] rowVersion, CancellationToken ct)
        => await db.MeetingBookings.SingleOrDefaultAsync(m => m.BookingId == bookingId && m.RowVersion == rowVersion, ct)
           ?? throw new ConflictException("Lịch hẹn đã thay đổi. Vui lòng tải lại.");

    private async Task SaveBookingAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConflictException("Lịch hẹn đã thay đổi. Vui lòng tải lại.", ex);
        }
    }
}
