using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Topics.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class TopicWriteRepository : ITopicWriteRepository
{
    private readonly AppDbContext _db;

    public TopicWriteRepository(AppDbContext db)
    {
        _db = db;
    }

    private static bool ValidStatus(string s) => s is "open" or "closed" or "archived";

    public async Task<Guid> CreateAsync(CreateTopicRequest req, Guid createdBy, CancellationToken ct)
    {
        var status = NormalizeStatus(req.Status);

        var titleTrim = req.Title.Trim();
        var dup = await _db.topics.AsNoTracking()
            .AnyAsync(t =>
                t.semester_id == req.SemesterId &&
                t.title.ToLower() == titleTrim.ToLower(), ct);

        if (dup)
            throw new ConflictException("Tên đề tài đã tồn tại trong học kỳ này.");

        var entity = new topic
        {
            topic_id    = Guid.NewGuid(),
            semester_id = req.SemesterId,
            major_id    = req.MajorId,
            title       = titleTrim,
            description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description,
            status      = status,
            created_by  = createdBy,
            created_at  = DateTime.UtcNow
        };

        _db.topics.Add(entity);
        await _db.SaveChangesAsync(ct);
        return entity.topic_id;
    }

    public async Task UpdateAsync(Guid topicId, UpdateTopicRequest req, CancellationToken ct)
    {
        var status = NormalizeStatus(req.Status);

        var entity = await _db.topics
            .FirstOrDefaultAsync(x => x.topic_id == topicId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề tài.");

        if (req.SemesterId == Guid.Empty)
            throw new BadRequestException("SemesterId không hợp lệ.");

        var targetSemesterId = req.SemesterId ?? entity.semester_id;
        var titleTrim = req.Title.Trim();
        if (!string.Equals(entity.title, titleTrim, StringComparison.Ordinal) || entity.semester_id != targetSemesterId)
        {
            var dup = await _db.topics.AsNoTracking()
                .AnyAsync(t =>
                    t.semester_id == targetSemesterId &&
                    t.topic_id != entity.topic_id &&
                    t.title.ToLower() == titleTrim.ToLower(), ct);

            if (dup)
                throw new ConflictException("Tên đề tài đã tồn tại trong học kỳ này.");
        }

        entity.title       = titleTrim;
        entity.description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description;
        entity.status      = status;
        entity.major_id    = req.MajorId;
        entity.semester_id = targetSemesterId;

        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid topicId, CancellationToken ct)
    {
        var entity = await _db.topics
            .FirstOrDefaultAsync(x => x.topic_id == topicId, ct);

        if (entity is null) return;

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.groups.Where(g => g.topic_id == topicId)
            .ExecuteUpdateAsync(s => s.SetProperty(g => g.topic_id, (Guid?)null), ct);
        await _db.invitations.Where(i => i.topic_id == topicId)
            .ExecuteDeleteAsync(ct);

        _db.topics.Remove(entity);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task SetStatusAsync(Guid topicId, string status, CancellationToken ct)
    {
        var normalized = NormalizeStatus(status);
        var entity = await _db.topics.FirstOrDefaultAsync(x => x.topic_id == topicId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề tài.");
        entity.status = normalized;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<(Guid topicId, bool created)> UpsertAsync(
        Guid semesterId,
        string title,
        string? description,
        string status,
        Guid? majorId,
        IReadOnlyList<string>? skills,
        Guid createdBy,
        CancellationToken ct)
    {
        status = NormalizeStatus(status);
        var titleTrim = title.Trim();
        var serializedSkills = SerializeSkills(skills);

        var exist = await _db.topics
            .FirstOrDefaultAsync(t =>
                t.semester_id == semesterId &&
                t.title.ToLower() == titleTrim.ToLower(), ct);

        if (exist is null)
        {
            var entity = new topic
            {
                topic_id    = Guid.NewGuid(),
                semester_id = semesterId,
                major_id    = majorId,
                title       = titleTrim,
                description = string.IsNullOrWhiteSpace(description) ? null : description,
                skills      = serializedSkills,
                status      = status,
                created_by  = createdBy,
                created_at  = DateTime.UtcNow
            };

            _db.topics.Add(entity);
            await _db.SaveChangesAsync(ct);
            return (entity.topic_id, true);
        }

        if (!string.IsNullOrWhiteSpace(description))
            exist.description = description;

        exist.status = status;
        if (majorId.HasValue)
            exist.major_id = majorId;

        if (serializedSkills is not null)
            exist.skills = serializedSkills;

        await _db.SaveChangesAsync(ct);
        return (exist.topic_id, false);
    }

    private static string NormalizeStatus(string status)
    {
        if (string.IsNullOrWhiteSpace(status)) return "open";
        var s = status.Trim().ToLowerInvariant();
        if (!ValidStatus(s))
            throw new BadRequestException("Status phải là open, closed hoặc archived.");
        return s;
    }

    private static string? SerializeSkills(IEnumerable<string>? skills)
    {
        if (skills is null)
            return null;

        var normalized = skills
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        return normalized.Count == 0
            ? null
            : JsonSerializer.Serialize(normalized);
    }

}
