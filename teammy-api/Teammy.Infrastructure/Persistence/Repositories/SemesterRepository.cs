using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class SemesterRepository : ISemesterRepository
{
    private readonly AppDbContext _db;

    public SemesterRepository(AppDbContext db)
    {
        _db = db;
    }
    public async Task<Guid> CreateAsync(
        string season,
        int year,
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken ct)
    {
        var entity = new Semester
        {
            SemesterId = Guid.NewGuid(),
            Season      = season,
            Year        = year,
            StartDate  = startDate,
            EndDate    = endDate,
            IsActive   = false
        };

        _db.Semesters.Add(entity);
        await _db.SaveChangesAsync(ct);
        return entity.SemesterId;
    }
    public Task<bool> LockAsync(Guid semesterId, CancellationToken ct)
        => _db.Database.SqlQuery<Guid>(
            $"SELECT semester_id AS [Value] FROM teammy.semesters WITH (UPDLOCK, HOLDLOCK) WHERE semester_id = {semesterId}")
            .AnyAsync(ct);

    public async Task<bool> UpdateAsync(
        Guid semesterId,
        string season,
        int year,
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken ct)
    {
        var entity = await _db.Semesters
            .SingleOrDefaultAsync(s => s.SemesterId == semesterId, ct);

        if (entity is null) return false;

        entity.Season     = season;
        entity.Year       = year;
        entity.StartDate = startDate;
        entity.EndDate   = endDate;

        await _db.SaveChangesAsync(ct);
        return true;
    }
    public async Task<bool> UpsertPolicyAsync(
        Guid semesterId,
        SemesterPolicyUpsertRequest req,
        CancellationToken ct)
    {
        var sem = await _db.Semesters
            .Include(s => s.SemesterPolicy)
            .SingleOrDefaultAsync(s => s.SemesterId == semesterId, ct);

        if (sem is null) return false;

        var policy = sem.SemesterPolicy;
        var now = DateTime.UtcNow;
        var today = DateOnly.FromDateTime(now);
        if (policy != null && policy.TeamSelfSelectEnd < today && req.TeamSelfSelectEnd >= today)
        {
            // Gia hạn chính sách không mở lại bài và đơn đã hết hạn khi worker chưa kịp chạy.
            await _db.RecruitmentPosts.Where(p => p.SemesterId == semesterId && p.Status == "open")
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, "expired").SetProperty(p => p.UpdatedAt, now), ct);
            await _db.Candidates.Where(c => c.Post.SemesterId == semesterId && c.Status == "pending")
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.Status, "expired").SetProperty(c => c.UpdatedAt, now), ct);
        }
        if (policy is null)
        {
            policy = new SemesterPolicy
            {
                SemesterId = sem.SemesterId
            };
            _db.SemesterPolicies.Add(policy);
            sem.SemesterPolicy = policy;
        }

        policy.TeamSelfSelectStart  = req.TeamSelfSelectStart;
        policy.TeamSelfSelectEnd    = req.TeamSelfSelectEnd;
        policy.TeamSuggestStart      = req.TeamSuggestStart;
        policy.TopicSelfSelectStart = req.TopicSelfSelectStart;
        policy.TopicSelfSelectEnd   = req.TopicSelfSelectEnd;
        policy.TopicSuggestStart     = req.TopicSuggestStart;
        policy.DesiredGroupSizeMin  = req.DesiredGroupSizeMin;
        policy.DesiredGroupSizeMax  = req.DesiredGroupSizeMax;
        if (req.MaxGroupsPerMentor.HasValue)
            policy.MaxGroupsPerMentor = req.MaxGroupsPerMentor.Value;

        await _db.SaveChangesAsync(ct);
        return true;
    }
    public async Task<bool> SetMentorLimitAsync(Guid semesterId, int maxGroupsPerMentor, CancellationToken ct)
        => await _db.SemesterPolicies.Where(p => p.SemesterId == semesterId)
            .ExecuteUpdateAsync(update => update.SetProperty(p => p.MaxGroupsPerMentor, maxGroupsPerMentor), ct) > 0;

    public async Task<bool> ActivateAsync(Guid semesterId, CancellationToken ct)
    {
        await using var transaction = await _db.BeginOwnedTransactionAsync(ct);
        // Tuần tự hóa cả trường hợp chưa có học kỳ đang hoạt động.
        await _db.Database.SqlQuery<int>(
            $"SELECT COUNT(*) AS [Value] FROM teammy.semesters WITH (TABLOCKX, HOLDLOCK)")
            .SingleAsync(ct);

        var target = _db.Semesters.Where(s => s.SemesterId == semesterId);
        if (!await target.AnyAsync(ct))
            return false;

        await _db.Semesters.Where(s => s.IsActive && s.SemesterId != semesterId)
            .ExecuteUpdateAsync(update => update.SetProperty(s => s.IsActive, false), ct);
        await target.ExecuteUpdateAsync(update => update.SetProperty(s => s.IsActive, true), ct);

        await transaction.CommitAsync(ct);
        return true;
    }
}
