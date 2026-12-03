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
        var dup = await _db.Topics.AsNoTracking()
            .AnyAsync(t =>
                t.SemesterId == req.SemesterId &&
                t.Title.ToLower() == titleTrim.ToLower(), ct);

        if (dup)
            throw new ConflictException("Tên đề tài đã tồn tại trong học kỳ này.");

        var entity = new Topic
        {
            TopicId    = Guid.NewGuid(),
            SemesterId = req.SemesterId,
            MajorId    = req.MajorId,
            Title       = titleTrim,
            Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description,
            Status      = status,
            CreatedBy  = createdBy,
            CreatedAt  = DateTime.UtcNow
        };

        _db.Topics.Add(entity);
        await _db.SaveChangesAsync(ct);
        return entity.TopicId;
    }

    public async Task UpdateAsync(Guid topicId, UpdateTopicRequest req, CancellationToken ct)
    {
        var status = NormalizeStatus(req.Status);

        var entity = await _db.Topics
            .FirstOrDefaultAsync(x => x.TopicId == topicId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề tài.");

        if (req.SemesterId == Guid.Empty)
            throw new BadRequestException("SemesterId không hợp lệ.");

        var targetSemesterId = req.SemesterId ?? entity.SemesterId;
        var titleTrim = req.Title.Trim();
        if (!string.Equals(entity.Title, titleTrim, StringComparison.Ordinal) || entity.SemesterId != targetSemesterId)
        {
            var dup = await _db.Topics.AsNoTracking()
                .AnyAsync(t =>
                    t.SemesterId == targetSemesterId &&
                    t.TopicId != entity.TopicId &&
                    t.Title.ToLower() == titleTrim.ToLower(), ct);

            if (dup)
                throw new ConflictException("Tên đề tài đã tồn tại trong học kỳ này.");
        }

        entity.Title       = titleTrim;
        entity.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description;
        entity.Status      = status;
        entity.MajorId    = req.MajorId;
        entity.SemesterId = targetSemesterId;

        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid topicId, CancellationToken ct)
    {
        var entity = await _db.Topics
            .FirstOrDefaultAsync(x => x.TopicId == topicId, ct);

        if (entity is null) return;

        await using var tx = await _db.BeginOwnedTransactionAsync(ct);
        await _db.Groups.Where(g => g.TopicId == topicId)
            .ExecuteUpdateAsync(s => s.SetProperty(g => g.TopicId, (Guid?)null), ct);
        await _db.Invitations.Where(i => i.TopicId == topicId)
            .ExecuteDeleteAsync(ct);

        _db.Topics.Remove(entity);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public Task<bool> LockAsync(Guid topicId, CancellationToken ct)
        => _db.Database.SqlQuery<Guid>($"SELECT topic_id AS [Value] FROM teammy.topics WITH (UPDLOCK, HOLDLOCK) WHERE topic_id = {topicId}").AnyAsync(ct);

    public async Task SetStatusAsync(Guid topicId, string status, CancellationToken ct)
    {
        var normalized = NormalizeStatus(status);
        var entity = await _db.Topics.FirstOrDefaultAsync(x => x.TopicId == topicId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề tài.");
        entity.Status = normalized;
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

        var exist = await _db.Topics
            .FirstOrDefaultAsync(t =>
                t.SemesterId == semesterId &&
                t.Title.ToLower() == titleTrim.ToLower(), ct);

        if (exist is null)
        {
            var entity = new Topic
            {
                TopicId    = Guid.NewGuid(),
                SemesterId = semesterId,
                MajorId    = majorId,
                Title       = titleTrim,
                Description = string.IsNullOrWhiteSpace(description) ? null : description,
                Skills      = serializedSkills,
                Status      = status,
                CreatedBy  = createdBy,
                CreatedAt  = DateTime.UtcNow
            };

            _db.Topics.Add(entity);
            await _db.SaveChangesAsync(ct);
            return (entity.TopicId, true);
        }

        if (!string.IsNullOrWhiteSpace(description))
            exist.Description = description;

        exist.Status = status;
        if (majorId.HasValue)
            exist.MajorId = majorId;

        if (serializedSkills is not null)
            exist.Skills = serializedSkills;

        await _db.SaveChangesAsync(ct);
        return (exist.TopicId, false);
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
