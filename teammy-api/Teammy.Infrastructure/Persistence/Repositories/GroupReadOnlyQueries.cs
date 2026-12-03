using Teammy.Application.Common.Exceptions;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupReadOnlyQueries(AppDbContext db) : IGroupReadOnlyQueries
{
    public async Task<Guid?> GetActiveSemesterIdAsync(CancellationToken ct)
        => await db.Semesters.Where(s => s.IsActive).Select(s => (Guid?)s.SemesterId).FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<GroupSummaryDto>> ListGroupsAsync(
       string? status, Guid? majorId, Guid? topicId, CancellationToken ct)
    {
        var activeStatuses = new[] { "member", "leader" };

        var q =
            from g in db.Groups.AsNoTracking()
            join s in db.Semesters.AsNoTracking()
                on g.SemesterId equals s.SemesterId
            join t in db.Topics.AsNoTracking()
                on g.TopicId equals t.TopicId into topicJoin
            from t in topicJoin.DefaultIfEmpty()
            join m in db.Majors.AsNoTracking()
                on g.MajorId equals m.MajorId into majorJoin
            from m in majorJoin.DefaultIfEmpty()
            join u in db.Users.AsNoTracking()
                on g.MentorId equals u.UserId into mentorJoin
            from u in mentorJoin.DefaultIfEmpty()
            select new { g, s, t, m, u};

        if (!string.IsNullOrWhiteSpace(status))
            q = q.Where(x => x.g.Status == status);

        if (majorId.HasValue)
            q = q.Where(x => x.g.MajorId == majorId.Value);

        if (topicId.HasValue)
            q = q.Where(x => x.g.TopicId == topicId.Value);

        var list = await q
            .Select(x => new GroupSummaryDto(
                x.g.GroupId,
                new SemesterDto(
                    x.s.SemesterId,
                    x.s.Season,
                    x.s.Year,
                    x.s.StartDate,
                    x.s.EndDate,
                    x.s.IsActive
                ),
                x.g.Name,
                x.g.Description,
                x.g.Status,
                x.g.MaxMembers,
                x.t == null ? null : new TopicDto(
                    x.t.TopicId,
                    x.t.Title,
                    x.t.Description
                ),
                x.m == null ? null : new MajorDto(
                    x.m.MajorId,
                    x.m.MajorName
                ),
                    x.u == null ? null : new MentorDto(
                      x.u.UserId,
                     x.u.DisplayName,
                      x.u.AvatarUrl,
                      x.u.Email
    ),
                db.GroupMembers.Count(m =>
                    m.GroupId == x.g.GroupId &&
                    activeStatuses.Contains(m.Status)),
                ParseSkills(x.g.Skills)
            ))
            .ToListAsync(ct);

        return list;
    }


    public async Task<GroupDetailDto?> GetGroupAsync(Guid id, CancellationToken ct)
    {
        var activeStatuses = new[] { "member", "leader" };
        return await db.Groups.AsNoTracking()
            .Where(g => g.GroupId == id)
            .Select(g => new GroupDetailDto(
                g.GroupId,
                g.SemesterId,
                g.Name,
                g.Description,
                g.Status,
                g.MaxMembers,
                g.TopicId,
                g.MajorId,
                db.GroupMembers.Count(m => m.GroupId == g.GroupId && activeStatuses.Contains(m.Status)),
                ParseSkills(g.Skills),
                g.MentorIds
            ))
            .FirstOrDefaultAsync(ct);
    }

    public Task<bool> IsLeaderAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking().AnyAsync(x => x.GroupId == groupId && x.UserId == userId && x.Status == "leader", ct);

    public Task<bool> HasActiveMembershipInSemesterAsync(Guid userId, Guid semesterId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking().AnyAsync(x => x.UserId == userId && x.SemesterId == semesterId && (x.Status == "pending" || x.Status == "member" || x.Status == "leader"), ct);

    public async Task<(int MaxMembers, int ActiveCount)> GetGroupCapacityAsync(Guid groupId, CancellationToken ct)
    {
        var g = await db.Groups.AsNoTracking().FirstOrDefaultAsync(x => x.GroupId == groupId, ct)
            ?? throw new NotFoundException("Không tìm thấy nhóm.");
        var activeCount = await db.GroupMembers.AsNoTracking().CountAsync(x => x.GroupId == groupId && (x.Status == "member" || x.Status == "leader"), ct);
        return (g.MaxMembers, activeCount);
    }

    public async Task<Guid?> GetLeaderGroupIdAsync(Guid userId, Guid semesterId, CancellationToken ct)
    {
        var groupId = await db.GroupMembers.AsNoTracking()
            .Where(m => m.UserId == userId && m.SemesterId == semesterId && m.Status == "leader")
            .Select(m => (Guid?)m.GroupId)
            .FirstOrDefaultAsync(ct);
        return groupId;
    }

    public async Task<IReadOnlyList<MyGroupDto>> ListMyGroupsAsync(
        Guid userId,
        Guid? semesterId,
        CancellationToken ct)
    {
        var hasExplicitSemesterId = semesterId.HasValue;
        Guid? semId = semesterId;
        if (!semId.HasValue)
        {
            semId = await db.StudentSemesters.AsNoTracking()
                .Where(s => s.UserId == userId && s.IsCurrent)
                .Select(s => (Guid?)s.SemesterId)
                .FirstOrDefaultAsync(ct);
        if (!semId.HasValue)
        {
            semId = await db.StudentSemesters.AsNoTracking()
                .Where(s => s.UserId == userId && s.IsCurrent)
                .Select(s => (Guid?)s.SemesterId)
                .FirstOrDefaultAsync(ct);
        }

        if (!semId.HasValue)
        {
            semId = await db.Semesters.AsNoTracking()
                .Where(s => s.IsActive)
                .Select(s => (Guid?)s.SemesterId)
                .FirstOrDefaultAsync(ct);
        }
        }

        var activeStatuses = new[] { "member", "leader" };

        var memberGroups = new List<MyGroupDto>();
        var mentorGroups = new List<MyGroupDto>();

        if (semId.HasValue)
        {
            memberGroups = await (
                from m in db.GroupMembers.AsNoTracking()
                join g in db.Groups.AsNoTracking() on m.GroupId equals g.GroupId
                where m.UserId == userId && g.SemesterId == semId.Value
                select new MyGroupDto(
                    g.GroupId,
                    g.SemesterId,
                    g.Name,
                    g.Status,
                    g.MaxMembers,
                    db.GroupMembers.Count(x => x.GroupId == g.GroupId && activeStatuses.Contains(x.Status)),
                    m.Status
                )
            ).ToListAsync(ct);
        }

        if (hasExplicitSemesterId && semId.HasValue)
        {
            mentorGroups = await (
                from g in db.Groups.AsNoTracking()
                where g.SemesterId == semId.Value
                      && (g.MentorId == userId
                          || (g.MentorIds != null && g.MentorIds.Contains(userId)))
                select new MyGroupDto(
                    g.GroupId,
                    g.SemesterId,
                    g.Name,
                    g.Status,
                    g.MaxMembers,
                    db.GroupMembers.Count(x => x.GroupId == g.GroupId && activeStatuses.Contains(x.Status)),
                    "mentor"
                )
            ).ToListAsync(ct);
        }
        else
        {
            mentorGroups = await (
                from g in db.Groups.AsNoTracking()
                where g.MentorId == userId
                      || (g.MentorIds != null && g.MentorIds.Contains(userId))
                select new MyGroupDto(
                    g.GroupId,
                    g.SemesterId,
                    g.Name,
                    g.Status,
                    g.MaxMembers,
                    db.GroupMembers.Count(x => x.GroupId == g.GroupId && activeStatuses.Contains(x.Status)),
                    "mentor"
                )
            ).ToListAsync(ct);
        }

        if (memberGroups.Count == 0 && mentorGroups.Count == 0)
            return Array.Empty<MyGroupDto>();

        return memberGroups
            .Concat(mentorGroups)
            .GroupBy(x => x.GroupId)
            .Select(g => g.First())
            .ToList();
    }
    public async Task<GroupMentorDto?> GetMentorAsync(Guid groupId, CancellationToken ct)
    {
        var info = await db.Groups.AsNoTracking()
            .Where(g => g.GroupId == groupId)
            .Select(g => new { g.MentorId, g.MentorIds })
            .FirstOrDefaultAsync(ct);
        if (info is null)
            return null;

        Guid? mentorId = info.MentorId;
        if (!mentorId.HasValue && info.MentorIds is { Length: > 0 })
            mentorId = info.MentorIds[0];
        if (!mentorId.HasValue)
            return null;

        return await db.Users.AsNoTracking()
            .Where(u => u.UserId == mentorId.Value)
            .Select(u => new GroupMentorDto(
                u.UserId,
                u.Email!,
                u.DisplayName!,
                u.AvatarUrl))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<GroupMentorDto>> GetMentorsAsync(Guid groupId, CancellationToken ct)
    {
        var info = await db.Groups.AsNoTracking()
            .Where(g => g.GroupId == groupId)
            .Select(g => new { g.MentorId, g.MentorIds })
            .FirstOrDefaultAsync(ct);
        if (info is null)
            return Array.Empty<GroupMentorDto>();

        var ids = new List<Guid>();
        if (info.MentorIds is { Length: > 0 })
            ids.AddRange(info.MentorIds);
        if (info.MentorId.HasValue)
            ids.Add(info.MentorId.Value);
        if (ids.Count == 0)
            return Array.Empty<GroupMentorDto>();

        var distinctIds = ids.Distinct().ToList();
        var mentors = await db.Users.AsNoTracking()
            .Where(u => distinctIds.Contains(u.UserId))
            .Select(u => new GroupMentorDto(
                u.UserId,
                u.Email!,
                u.DisplayName!,
                u.AvatarUrl))
            .ToListAsync(ct);
        return mentors;
    }
    public async Task<IReadOnlyList<Teammy.Application.Groups.Dtos.GroupMemberDto>> ListActiveMembersAsync(Guid groupId, CancellationToken ct)
    {
        var members = await (from m in db.GroupMembers.AsNoTracking()
                             join u in db.Users.AsNoTracking() on m.UserId equals u.UserId
                             where m.GroupId == groupId && (m.Status == "member" || m.Status == "leader")
                             orderby m.Status descending, m.JoinedAt
                             select new { Member = m, User = u }).ToListAsync(ct);

        var memberIds = members.Select(x => x.Member.GroupMemberId).ToList();
        var rolesLookup = await db.GroupMemberRoles.AsNoTracking()
            .Where(r => memberIds.Contains(r.GroupMemberId))
            .GroupBy(r => r.GroupMemberId)
            .Select(g => new
            {
                GroupMemberId = g.Key,
                Role = g
                    .OrderByDescending(r => r.AssignedAt)
                    .Select(r => r.RoleName)
                    .FirstOrDefault()
            })
            .ToDictionaryAsync(x => x.GroupMemberId, x => x.Role, ct);

        return members.Select(x => new Teammy.Application.Groups.Dtos.GroupMemberDto(
            x.User.UserId,
            x.User.Email!,
            x.User.DisplayName!,
            x.Member.Status,
            x.Member.JoinedAt,
            x.User.AvatarUrl,
            rolesLookup.TryGetValue(x.Member.GroupMemberId, out var role) ? role : null)).ToList();
    }

    public Task<bool> IsActiveMemberAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.GroupMembers.AsNoTracking()
            .AnyAsync(m => m.GroupId == groupId
                           && m.UserId == userId
                           && (m.Status == "member" || m.Status == "leader"), ct);

    public Task<bool> IsMentorAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.Groups.AsNoTracking()
            .AnyAsync(g => g.GroupId == groupId
                           && (g.MentorId == userId
                               || (g.MentorIds != null && g.MentorIds.Contains(userId))), ct);
    public async Task<Teammy.Application.Groups.Dtos.UserGroupCheckDto> CheckUserGroupAsync(Guid userId, Guid? semesterId, bool includePending, CancellationToken ct)
    {
        Guid? semId = semesterId;
        if (!semId.HasValue)
        {
            semId = await db.StudentSemesters.AsNoTracking()
                .Where(s => s.UserId == userId && s.IsCurrent)
                .Select(s => (Guid?)s.SemesterId)
                .FirstOrDefaultAsync(ct);
            if (!semId.HasValue)
                semId = await db.Semesters.AsNoTracking()
                    .Where(s => s.IsActive)
                    .Select(s => (Guid?)s.SemesterId)
                    .FirstOrDefaultAsync(ct);
        }

        if (!semId.HasValue)
            return new Teammy.Application.Groups.Dtos.UserGroupCheckDto(false, Guid.Empty, null, null);

        var statuses = includePending ? new[] { "pending", "member", "leader" } : new[] { "member", "leader" };

        var row = await db.GroupMembers.AsNoTracking()
            .Where(m => m.UserId == userId && m.SemesterId == semId.Value && statuses.Contains(m.Status))
            .Select(m => new { m.GroupId, m.Status })
            .FirstOrDefaultAsync(ct);

        return row is null
            ? new Teammy.Application.Groups.Dtos.UserGroupCheckDto(false, semId.Value, null, null)
            : new Teammy.Application.Groups.Dtos.UserGroupCheckDto(true, semId.Value, row.GroupId, row.Status);
    }

    public Task<(Guid SemesterId, string? Season, int? Year, DateOnly? StartDate, DateOnly? EndDate, bool IsActive)?> GetSemesterAsync(Guid semesterId, CancellationToken ct)
        => db.Semesters.AsNoTracking()
            .Where(s => s.SemesterId == semesterId)
            .Select(s => new ValueTuple<Guid, string?, int?, DateOnly?, DateOnly?, bool>(s.SemesterId, s.Season, s.Year, s.StartDate, s.EndDate, s.IsActive))
            .FirstOrDefaultAsync(ct)
            .ContinueWith(t => t.Result == default ? (ValueTuple<Guid, string?, int?, DateOnly?, DateOnly?, bool>?)null : t.Result, ct);
    public Task<(Guid TopicId, string Title,string? Description, string Status, Guid CreatedBy, DateTime? CreatedAt)?> GetTopicAsync(Guid topicId, CancellationToken ct)
        => db.Topics.AsNoTracking()
            .Where(t => t.TopicId == topicId)
            .Select(t => new ValueTuple<Guid, string, string?, string, Guid, DateTime?>(t.TopicId, t.Title, t.Description, t.Status, t.CreatedBy, t.CreatedAt))
            .FirstOrDefaultAsync(ct)
            .ContinueWith(t => t.Result == default ? (ValueTuple<Guid, string, string?, string, Guid, DateTime?>?)null : t.Result, ct);

    public async Task<(int MinSize, int MaxSize)> GetGroupSizePolicyAsync(Guid semesterId, CancellationToken ct)
    {
        var policy = await db.SemesterPolicies.AsNoTracking()
            .Where(p => p.SemesterId == semesterId)
            .Select(p => new { p.DesiredGroupSizeMin, p.DesiredGroupSizeMax })
            .FirstOrDefaultAsync(ct);
        if (policy is null)
            return (4, 6);
        var min = policy.DesiredGroupSizeMin <= 0 ? 4 : policy.DesiredGroupSizeMin;
        var max = policy.DesiredGroupSizeMax < min ? min : policy.DesiredGroupSizeMax;
        return (min, max);
    }
    public Task<(Guid MajorId, string MajorName)?> GetMajorAsync(Guid majorId, CancellationToken ct)
        => db.Majors.AsNoTracking()
            .Where(m => m.MajorId == majorId)
            .Select(m => new ValueTuple<Guid, string>(m.MajorId, m.MajorName))
            .FirstOrDefaultAsync(ct)
            .ContinueWith(t => t.Result == default ? (ValueTuple<Guid, string>?)null : t.Result, ct);

    public Task<bool> GroupNameExistsAsync(Guid semesterId, string name, Guid? excludeGroupId, CancellationToken ct)
        => db.Groups.AsNoTracking()
            .AnyAsync(g => g.SemesterId == semesterId && g.Name == name && (!excludeGroupId.HasValue || g.GroupId != excludeGroupId.Value), ct);

    public async Task<IReadOnlyList<Teammy.Application.Groups.Dtos.GroupPendingItemDto>> GetUnifiedPendingAsync(Guid groupId, CancellationToken ct)
    {
        var apps = await (
            from c in db.Candidates.AsNoTracking()
            join p in db.RecruitmentPosts.AsNoTracking() on c.PostId equals p.PostId
            join u in db.Users.AsNoTracking() on c.ApplicantUserId equals u.UserId
            where p.GroupId == groupId && c.Status == "pending" && c.ApplicantUserId != null
            orderby c.CreatedAt descending
            select new Teammy.Application.Groups.Dtos.GroupPendingItemDto(
                "application",
                c.CandidateId,
                p.PostId,
                u.UserId,
                u.Email!,
                u.DisplayName!,
                u.AvatarUrl,
                c.CreatedAt,
                c.Message,
                null,
                null,
                null)
        ).ToListAsync(ct);

        var invs = await (
            from i in db.Invitations.AsNoTracking()
            join u in db.Users.AsNoTracking() on i.InviteeUserId equals u.UserId into uu
            from u in uu.DefaultIfEmpty()
            join t in db.Topics.AsNoTracking() on i.TopicId equals t.TopicId into tt
            from t in tt.DefaultIfEmpty()
            where i.GroupId == groupId && i.Status == "pending"
                  && (i.TopicId == null || i.RespondedAt != null)
            orderby i.CreatedAt descending
            select new Teammy.Application.Groups.Dtos.GroupPendingItemDto(
                i.TopicId != null ? "mentor_invitation" : "invitation",
                i.InvitationId,
                null,
                i.InviteeUserId,
                u != null ? u.Email! : string.Empty,
                u != null ? u.DisplayName! : string.Empty,
                u != null ? u.AvatarUrl : null,
                i.CreatedAt,
                i.Message,
                i.TopicId,
                t != null ? t.Title : null,
                i.RespondedAt)
        ).ToListAsync(ct);

        var combined = apps
            .Concat(invs)
            .ToList();

        var reminder = await CreateMentorReminderAsync(groupId, ct);
        if (reminder is not null)
            combined.Add(reminder);

        return combined
            .OrderByDescending(x => x.CreatedAt)
            .ToList();
    }

    internal static IReadOnlyList<string>? ParseSkills(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            using var doc = JsonDocument.Parse(json);
            var tokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            CollectSkillTokens(doc.RootElement, tokens);
            if (tokens.Count == 0) return null;
            return tokens
                .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
                .ToList();
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static void CollectSkillTokens(JsonElement element, HashSet<string> tokens)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Array:
                foreach (var el in element.EnumerateArray())
                    CollectSkillTokens(el, tokens);
                break;
            case JsonValueKind.String:
                foreach (var token in Tokenize(el: element.GetString()))
                    tokens.Add(token);
                break;
            case JsonValueKind.Object:
                if (element.TryGetProperty("skill_tags", out var skillTags))
                    CollectSkillTokens(skillTags, tokens);
                if (element.TryGetProperty("skills", out var skills))
                    CollectSkillTokens(skills, tokens);
                if (element.TryGetProperty("primary_role", out var primary))
                    CollectSkillTokens(primary, tokens);
                break;
        }
    }

    private static IEnumerable<string> Tokenize(string? el)
    {
        if (string.IsNullOrWhiteSpace(el))
            yield break;
        var separators = new[] { ',', ';', '/', '|', '\n', '\r' };
        foreach (var part in el.Split(separators, StringSplitOptions.RemoveEmptyEntries))
        {
            var trimmed = part.Trim();
            if (!string.IsNullOrWhiteSpace(trimmed))
                yield return trimmed;
        }
    }

    private async Task<GroupPendingItemDto?> CreateMentorReminderAsync(Guid groupId, CancellationToken ct)
    {
        var info = await db.Groups.AsNoTracking()
            .Where(g => g.GroupId == groupId)
            .Select(g => new
            {
                g.GroupId,
                g.TopicId,
                g.MentorId,
                g.MentorIds,
                g.MaxMembers,
                g.UpdatedAt
            })
            .FirstOrDefaultAsync(ct);

        var hasMentor = info?.MentorId.HasValue == true
            || (info?.MentorIds is { Length: > 0 });

        if (info is null || !info.TopicId.HasValue || !hasMentor)
            return null;

        var activeStatuses = new[] { "member", "leader" };
        var activeCount = await db.GroupMembers.AsNoTracking()
            .CountAsync(m => m.GroupId == groupId && activeStatuses.Contains(m.Status), ct);
        if (activeCount >= info.MaxMembers)
            return null;

        var topicTitle = await db.Topics.AsNoTracking()
            .Where(t => t.TopicId == info.TopicId.Value)
            .Select(t => t.Title)
            .FirstOrDefaultAsync(ct);

        var missing = info.MaxMembers - activeCount;
        var message = $"Mentor đã xác nhận nhưng nhóm mới có {activeCount}/{info.MaxMembers} thành viên. Cần tuyển thêm {missing} thành viên.";

        return new GroupPendingItemDto(
            "member_reminder",
            groupId,
            null,
            Guid.Empty,
            string.Empty,
            string.Empty,
            null,
            info.UpdatedAt,
            message,
            info.TopicId,
            topicTitle,
            null);
    }
}
