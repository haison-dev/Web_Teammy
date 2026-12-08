using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Schedule.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ScheduleRepository(AppDbContext db) : IScheduleRepository
{
    public async Task<Guid> CreateMilestoneAsync(ScheduleMilestoneModel model, CancellationToken ct)
    {
        var entity = new ScheduleMilestone { SemesterId = model.SemesterId };
        Apply(entity, model);
        db.ScheduleMilestones.Add(entity);
        await SaveMilestoneAsync(ct);
        return entity.MilestoneId;
    }

    public async Task UpdateMilestoneAsync(Guid milestoneId, ScheduleMilestoneModel model, CancellationToken ct)
    {
        var entity = await db.ScheduleMilestones.FirstOrDefaultAsync(m => m.MilestoneId == milestoneId, ct)
            ?? throw new NotFoundException("Không tìm thấy mốc lịch.");
        Apply(entity, model);
        entity.UpdatedAt = DateTime.UtcNow;
        await SaveMilestoneAsync(ct);
    }

    public Task DeleteMilestoneAsync(Guid milestoneId, CancellationToken ct)
        => db.ScheduleMilestones.Where(m => m.MilestoneId == milestoneId).ExecuteDeleteAsync(ct);

    public async Task<Guid> CreateSessionAsync(ScheduleSessionModel model, CancellationToken ct)
    {
        var entity = new ScheduleSession { MilestoneId = model.MilestoneId };
        Apply(entity, model);
        db.ScheduleSessions.Add(entity);
        await db.SaveChangesAsync(ct);
        return entity.SessionId;
    }

    public async Task UpdateSessionAsync(Guid sessionId, ScheduleSessionModel model, CancellationToken ct)
    {
        var entity = await db.ScheduleSessions.Include(s => s.Lecturers).FirstOrDefaultAsync(s => s.SessionId == sessionId, ct)
            ?? throw new NotFoundException("Không tìm thấy buổi.");
        db.ScheduleSessionLecturers.RemoveRange(entity.Lecturers.Where(l => !model.LecturerIds.Contains(l.LecturerId)));
        Apply(entity, model);
        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteSessionAsync(Guid sessionId, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        await db.ScheduleSessionLecturers.Where(l => l.SessionId == sessionId).ExecuteDeleteAsync(ct);
        await db.ScheduleSessions.Where(s => s.SessionId == sessionId).ExecuteDeleteAsync(ct);
        await tx.CommitAsync(ct);
    }

    private static void Apply(ScheduleMilestone entity, ScheduleMilestoneModel model)
    {
        entity.Name = model.Name;
        entity.Kind = model.Kind;
        entity.SortOrder = model.SortOrder;
        entity.Description = model.Description;
        entity.StartDate = model.StartDate;
        entity.EndDate = model.EndDate;
    }

    private static void Apply(ScheduleSession entity, ScheduleSessionModel model)
    {
        entity.GroupId = model.GroupId;
        entity.StartUtc = model.StartUtc;
        entity.EndUtc = model.EndUtc;
        entity.IsTimeTbd = model.IsTimeTbd;
        entity.Room = model.Room;
        entity.Note = model.Note;
        var kept = entity.Lecturers.Select(l => l.LecturerId).ToHashSet();
        foreach (var id in model.LecturerIds.Where(id => !kept.Contains(id)))
            entity.Lecturers.Add(new ScheduleSessionLecturer { LecturerId = id });
    }

    private async Task SaveMilestoneAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex) when (ex.Violates(AppDbContext.ScheduleMilestoneNameIndex))
        {
            throw new ConflictException("Học kỳ đã có mốc cùng tên.", ex);
        }
    }
}
