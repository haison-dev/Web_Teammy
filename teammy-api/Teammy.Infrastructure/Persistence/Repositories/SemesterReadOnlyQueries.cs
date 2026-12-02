using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Dtos;
using Teammy.Domain.Semesters;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class SemesterReadOnlyQueries : ISemesterReadOnlyQueries
{
    private readonly AppDbContext _db;

    public SemesterReadOnlyQueries(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<SemesterSummaryDto>> ListAsync(CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        var items = await _db.Semesters
            .Include(s => s.SemesterPolicy)
            .OrderByDescending(s => s.Year)
            .ThenBy(s => s.Season)
            .ToListAsync(ct);

        return items.Select(s =>
        {
            SemesterPolicyDto? policy = null;
            if (s.SemesterPolicy is not null)
            {
                var p = s.SemesterPolicy;
                policy = new SemesterPolicyDto(
                    p.TeamSelfSelectStart,
                    p.TeamSelfSelectEnd,
                    p.TeamSuggestStart,
                    p.TopicSelfSelectStart,
                    p.TopicSelfSelectEnd,
                    p.TopicSuggestStart,
                    p.DesiredGroupSizeMin,
                    p.DesiredGroupSizeMax
                );
            }

            return new SemesterSummaryDto(
                s.SemesterId,
                s.Season ?? string.Empty,
                s.Year ?? 0,
                s.StartDate ?? default,
                s.EndDate ?? default,
                s.IsActive,
                GetPhase(now, s),
                policy
            );
        }).ToList();
    }

    public async Task<SemesterDetailDto?> GetByIdAsync(Guid semesterId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        var s = await _db.Semesters
            .Include(x => x.SemesterPolicy)
            .SingleOrDefaultAsync(x => x.SemesterId == semesterId, ct);

        return s is null ? null : MapDetail(now, s);
    }

    public async Task<SemesterDetailDto?> GetActiveAsync(CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        var s = await _db.Semesters
            .Include(x => x.SemesterPolicy)
            .SingleOrDefaultAsync(x => x.IsActive, ct);

        return s is null ? null : MapDetail(now, s);
    }

    public Task<SemesterPolicyDto?> GetPolicyAsync(Guid semesterId, CancellationToken ct)
        => _db.SemesterPolicies.AsNoTracking()
            .Where(p => p.SemesterId == semesterId)
            .Select(p => new SemesterPolicyDto(
                p.TeamSelfSelectStart,
                p.TeamSelfSelectEnd,
                p.TeamSuggestStart,
                p.TopicSelfSelectStart,
                p.TopicSelfSelectEnd,
                p.TopicSuggestStart,
                p.DesiredGroupSizeMin,
                p.DesiredGroupSizeMax))
            .FirstOrDefaultAsync(ct);

    public async Task<bool> ExistsAsync(string normalizedSeason, int year, Guid? excludeSemesterId, CancellationToken ct)
    {
        var season = NormalizeSeason(normalizedSeason);
        var items = await _db.Semesters.AsNoTracking()
            .Select(s => new
            {
                s.SemesterId,
                s.Season,
                s.Year,
                s.StartDate,
                s.EndDate
            })
            .ToListAsync(ct);

        return items.Any(s =>
            string.Equals(NormalizeSeason(s.Season), season, StringComparison.Ordinal) &&
            ResolveYear(s.Year, s.StartDate, s.EndDate) == year &&
            (!excludeSemesterId.HasValue || s.SemesterId != excludeSemesterId.Value));
    }

    public async Task<int> CountByYearAsync(int year, CancellationToken ct)
    {
        var items = await _db.Semesters.AsNoTracking()
            .Select(s => new { s.Year, s.StartDate, s.EndDate })
            .ToListAsync(ct);

        return items.Count(s => ResolveYear(s.Year, s.StartDate, s.EndDate) == year);
    }

    private static SemesterDetailDto MapDetail(DateTime now, Models.Semester s)
    {
        SemesterPolicyDto? p = null;
        if (s.SemesterPolicy is not null)
        {
            var sp = s.SemesterPolicy;
            p = new SemesterPolicyDto(
                sp.TeamSelfSelectStart,
                sp.TeamSelfSelectEnd,
                sp.TeamSuggestStart,
                sp.TopicSelfSelectStart,
                sp.TopicSelfSelectEnd,
                sp.TopicSuggestStart,
                sp.DesiredGroupSizeMin,
                sp.DesiredGroupSizeMax
            );
        }

        return new SemesterDetailDto(
            s.SemesterId,
            s.Season ?? string.Empty,
            s.Year ?? 0,
            s.StartDate ?? default,
            s.EndDate ?? default,
            s.IsActive,
            GetPhase(now, s),
            p
        );
    }

    private static SemesterPhase GetPhase(DateTime nowUtc, Models.Semester s)
    {
        var p = s.SemesterPolicy;
        if (p is null) return SemesterPhase.Unknown;
        var today = DateOnly.FromDateTime(nowUtc);
        var teamSelfStart = p.TeamSelfSelectStart;
        var teamSelfEnd = p.TeamSelfSelectEnd;
        var topicSelfStart = p.TopicSelfSelectStart;
        var topicSelfEnd = p.TopicSelfSelectEnd;
        var semesterEnd = s.EndDate ?? topicSelfEnd;
        if (teamSelfStart == default ||
            teamSelfEnd == default ||
            topicSelfStart == default ||
            topicSelfEnd == default)
        {
            return SemesterPhase.Unknown;
        }

        if (today < teamSelfStart) return SemesterPhase.BeforeTeamSelection;
        if (today <= teamSelfEnd) return SemesterPhase.TeamSelfSelection;
        if (today < topicSelfStart) return SemesterPhase.TeamSuggesting;
        if (today <= topicSelfEnd) return SemesterPhase.TopicSelfSelection;
        if (today <= semesterEnd) return SemesterPhase.TopicSuggesting;
        return SemesterPhase.Finished;
    }
    private static string NormalizeSeason(string? season)
        => string.IsNullOrWhiteSpace(season) ? string.Empty : season.Trim().ToUpperInvariant();

    private static int ResolveYear(int? year, DateOnly? start, DateOnly? end)
    {
        if (year.HasValue) return year.Value;
        if (start.HasValue) return start.Value.Year;
        if (end.HasValue) return end.Value.Year;
        return 0;
    }
}
