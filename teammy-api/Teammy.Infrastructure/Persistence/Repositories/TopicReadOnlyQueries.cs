using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Topics.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class TopicReadOnlyQueries : ITopicReadOnlyQueries
{
    private readonly AppDbContext _db;

    public TopicReadOnlyQueries(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<TopicListItemDto>> GetAllAsync(
        string? q,
        Guid? semesterId,
        string? status,
        Guid? majorId,
        Guid? ownerUserId,
        CancellationToken ct)
    {
        var src = _db.Topics
            .Include(t => t.Semester)
            .Include(t => t.Major)
            .Include(t => t.CreatedByNavigation)
            .Include(t => t.Mentors)
            .AsNoTracking()
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(q))
        {
            var pattern = $"%{q}%";
            src = src.Where(t =>
                EF.Functions.Like(t.Title, pattern) ||
                EF.Functions.Like(t.Description ?? string.Empty, pattern));
        }

        if (semesterId is not null)
            src = src.Where(t => t.SemesterId == semesterId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var st = status.Trim().ToLowerInvariant();
            src = src.Where(t => t.Status == st);
        }

        if (majorId is not null)
            src = src.Where(t => t.MajorId == majorId);

        if (ownerUserId.HasValue)
        {
            var ownerId = ownerUserId.Value;
            src = src.Where(t => t.CreatedBy == ownerId || t.Mentors.Any(m => m.UserId == ownerId));
        }

        var rows = await src
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new
            {
                t.TopicId,
                t.SemesterId,
                SemesterSeason = t.Semester.Season,
                SemesterYear = t.Semester.Year,
                t.MajorId,
                MajorName = t.Major != null ? t.Major.MajorName : null,
                t.Title,
                t.Description,
                t.Status,
                t.CreatedBy,
                CreatedByName = t.CreatedByNavigation.DisplayName,
                CreatedByEmail = t.CreatedByNavigation.Email,
                Mentors = t.Mentors
                    .OrderBy(m => m.DisplayName)
                    .Select(m => new TopicMentorDto(
                        m.UserId,
                        m.DisplayName,
                        m.Email))
                    .ToList(),
                t.CreatedAt,
                t.Skills
            })
            .ToListAsync(ct);

        var topicIds = rows.Select(r => r.TopicId).Distinct().ToList();
        var acceptedGroupMap = await _db.Groups.AsNoTracking()
            .Where(g => g.TopicId.HasValue && topicIds.Contains(g.TopicId.Value))
            .Select(g => new
            {
                g.TopicId,
                g.GroupId,
                g.Name
            })
            .ToListAsync(ct);
        var pendingInviteMap = await (
                from inv in _db.Invitations.AsNoTracking()
                join g in _db.Groups.AsNoTracking() on inv.GroupId equals g.GroupId
                where inv.TopicId.HasValue
                      && topicIds.Contains(inv.TopicId.Value)
                      && inv.Status == "pending"
                select new
                {
                    inv.TopicId,
                    g.GroupId,
                    g.Name,
                    Status = "pending_invitation"
                })
            .ToListAsync(ct);

        Dictionary<Guid, List<TopicGroupUsageDto>> BuildGroupDict(IEnumerable<dynamic> source)
            => source
                .GroupBy(x => (Guid)x.topic_id!)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => new TopicGroupUsageDto((Guid)x.group_id, (string)x.name, (string)x.Status)).ToList());

        IReadOnlyDictionary<Guid, List<TopicGroupUsageDto>> acceptedByTopic =
            BuildGroupDict(acceptedGroupMap.Select(x => new { topic_id = x.TopicId, group_id = x.GroupId, name = x.Name, Status = "accepted" }));
        IReadOnlyDictionary<Guid, List<TopicGroupUsageDto>> pendingByTopic =
            BuildGroupDict(pendingInviteMap.Select(x => new { topic_id = x.TopicId, group_id = x.GroupId, name = x.Name, Status = x.Status }));
        IReadOnlyDictionary<Guid, List<TopicGroupUsageDto>> rejectedByTopic =
            BuildGroupDict(await (
                    from inv in _db.Invitations.AsNoTracking()
                    join g in _db.Groups.AsNoTracking() on inv.GroupId equals g.GroupId
                    where inv.TopicId.HasValue
                          && topicIds.Contains(inv.TopicId.Value)
                          && inv.Status == "rejected"
                    select new
                    {
                        inv.TopicId,
                        g.GroupId,
                        g.Name,
                        Status = "rejected"
                    })
                .ToListAsync(ct));

        return rows
            .Select(r => new TopicListItemDto(
                r.TopicId,
                r.SemesterId,
                r.SemesterSeason,
                r.SemesterYear,
                r.MajorId,
                r.MajorName,
                r.Title,
                r.Description,
                r.Status,
                r.CreatedBy,
                r.CreatedByName,
                r.CreatedByEmail,
                r.Mentors,
                CombineGroups(r.TopicId, acceptedByTopic, pendingByTopic, rejectedByTopic),
                ParseSkills(r.Skills),
                r.CreatedAt))
            .ToList();
    }

    public async Task<TopicDetailDto?> GetByIdAsync(Guid topicId, CancellationToken ct)
    {
        var row = await _db.Topics
            .Include(t => t.Semester)
            .Include(t => t.Major)
            .Include(t => t.CreatedByNavigation)
            .Include(t => t.Mentors)
            .AsNoTracking()
            .Where(t => t.TopicId == topicId)
            .Select(t => new
            {
                t.TopicId,
                t.SemesterId,
                SemesterSeason = t.Semester.Season,
                SemesterYear = t.Semester.Year,
                t.MajorId,
                MajorName = t.Major != null ? t.Major.MajorName : null,
                t.Title,
                t.Description,
                t.Status,
                t.CreatedBy,
                CreatedByName = t.CreatedByNavigation.DisplayName,
                CreatedByEmail = t.CreatedByNavigation.Email,
                Mentors = t.Mentors
                    .OrderBy(m => m.DisplayName)
                    .Select(m => new TopicMentorDto(
                        m.UserId,
                        m.DisplayName,
                        m.Email))
                    .ToList(),
                t.CreatedAt,
                t.Skills
            })
            .FirstOrDefaultAsync(ct);

        if (row is null)
            return null;

        var acceptedGroups = await _db.Groups.AsNoTracking()
            .Where(g => g.TopicId == topicId)
            .Select(g => new TopicGroupUsageDto(g.GroupId, g.Name, "accepted"))
            .ToListAsync(ct);
        var pendingGroups = await (
                from inv in _db.Invitations.AsNoTracking()
                join g in _db.Groups.AsNoTracking() on inv.GroupId equals g.GroupId
                where inv.TopicId == topicId && inv.Status == "pending"
                select new TopicGroupUsageDto(g.GroupId, g.Name, "pending_invitation"))
            .ToListAsync(ct);
        var rejectedGroups = await (
                from inv in _db.Invitations.AsNoTracking()
                join g in _db.Groups.AsNoTracking() on inv.GroupId equals g.GroupId
                where inv.TopicId == topicId && inv.Status == "rejected"
                select new TopicGroupUsageDto(g.GroupId, g.Name, "rejected"))
            .ToListAsync(ct);
        var combinedGroups = acceptedGroups
            .Concat(pendingGroups)
            .Concat(rejectedGroups)
            .ToList();

        return new TopicDetailDto(
            row.TopicId,
            row.SemesterId,
            row.SemesterSeason,
            row.SemesterYear,
            row.MajorId,
            row.MajorName,
            row.Title,
            row.Description,
            row.Status,
            row.CreatedBy,
            row.CreatedByName,
            row.CreatedByEmail,
            row.Mentors,
            combinedGroups,
            ParseSkills(row.Skills),
            row.CreatedAt);
    }

    private static IReadOnlyList<TopicGroupUsageDto> CombineGroups(
        Guid topicId,
        IReadOnlyDictionary<Guid, List<TopicGroupUsageDto>> accepted,
        IReadOnlyDictionary<Guid, List<TopicGroupUsageDto>> pending,
        IReadOnlyDictionary<Guid, List<TopicGroupUsageDto>> rejected)
    {
        var list = new List<TopicGroupUsageDto>();
        if (accepted.TryGetValue(topicId, out var acc))
            list.AddRange(acc);
        if (pending.TryGetValue(topicId, out var pend))
            list.AddRange(pend);
        if (rejected.TryGetValue(topicId, out var rej))
            list.AddRange(rej);
        return list;
    }

    public async Task<Guid?> FindMajorIdByNameAsync(string majorName, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(majorName))
            return null;

        var normalized = majorName.Trim().ToLowerInvariant();

        return await _db.Majors
            .AsNoTracking()
            .Where(m => m.MajorName.ToLower() == normalized)
            .Select(m => (Guid?)m.MajorId)
            .FirstOrDefaultAsync(ct);
    }

    private static IReadOnlyList<string> ParseSkills(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return Array.Empty<string>();

        try
        {
            var parsed = JsonSerializer.Deserialize<List<string>>(json);
            if (parsed is null || parsed.Count == 0)
                return Array.Empty<string>();

            return parsed
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
        }
        catch (JsonException)
        {
            return Array.Empty<string>();
        }
    }

}
