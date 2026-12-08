using Teammy.Application.Common.Exceptions;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupRepository(AppDbContext db) : IGroupRepository
{
    private Task<GroupMember?> FindGroupMemberAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.GroupMembers.FirstOrDefaultAsync(x => x.GroupId == groupId && x.UserId == userId && (x.Status == "member" || x.Status == "leader"), ct);

    public async Task<Guid> CreateGroupAsync(Guid semesterId, Guid? topicId, Guid? majorId, string name, string? description, int maxMembers, string? skillsJson, CancellationToken ct)
    {
        var g = new Group
        {
            GroupId = Guid.NewGuid(),
            SemesterId = semesterId,
            TopicId = topicId,
            MajorId = majorId,
            Name = name,
            Description = description,
            MaxMembers = maxMembers,
            Status = "recruiting",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            Skills = skillsJson
        };
        db.Groups.Add(g);
        await db.SaveChangesAsync(ct);
        return g.GroupId;
    }

    public async Task AddMembershipAsync(Guid groupId, Guid userId, Guid semesterId, string status, CancellationToken ct)
    {
        var m = new GroupMember
        {
            GroupMemberId = Guid.NewGuid(),
            GroupId = groupId,
            UserId = userId,
            SemesterId = semesterId,
            Status = status,
            JoinedAt = DateTime.UtcNow
        };
        db.GroupMembers.Add(m);
        await db.SaveChangesAsync(ct);

        if (IsActiveStatus(status))
            await UpdateGroupSkillsFromActiveMembersAsync(groupId, ct);
    }

    public Task<string?> LockGroupStatusAsync(Guid groupId, CancellationToken ct)
        => db.Database.SqlQuery<string>(
            $"SELECT status AS [Value] FROM teammy.groups WITH (UPDLOCK, HOLDLOCK) WHERE group_id = {groupId}")
            .SingleOrDefaultAsync(ct);

    public Task<bool> LockMembershipUserAsync(Guid userId, CancellationToken ct)
        => db.Database.SqlQuery<Guid>(
            $"SELECT user_id AS [Value] FROM teammy.users WITH (UPDLOCK, HOLDLOCK) WHERE user_id = {userId}")
            .AnyAsync(ct);

    public async Task<bool> LeaveGroupAsync(Guid groupId, Guid userId, CancellationToken ct, bool removed = false)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        var status = await LockGroupStatusAsync(groupId, ct);
        var member = await FindGroupMemberAsync(groupId, userId, ct);
        if (member is null || status == "closed")
            return false;

        var now = DateTime.UtcNow;
        member.Status = removed ? "removed" : "left";
        member.LeftAt = now;
        await db.SaveChangesAsync(ct);
        await UnassignOpenTasksAsync(groupId, userId, ct);
        await UpdateGroupSkillsFromActiveMembersAsync(groupId, ct);

        await db.PendingApplications.Where(c => c.Post.GroupId == groupId
                && (c.ApplicantUserId == userId || c.AppliedByUserId == userId))
            .ExecuteUpdateAsync(update => update.SetProperty(c => c.Status, "withdrawn").SetProperty(c => c.UpdatedAt, now), ct);
        await db.Invitations.Where(i => i.GroupId == groupId && i.InviteeUserId == userId && i.Status == "pending")
            .ExecuteUpdateAsync(update => update.SetProperty(i => i.Status, "revoked").SetProperty(i => i.RespondedAt, now), ct);

        var remaining = await db.GroupMembers.CountAsync(m => m.GroupId == groupId && (m.Status == "member" || m.Status == "leader"), ct);
        if (remaining == 0)
        {
            var group = await db.Groups.SingleAsync(g => g.GroupId == groupId, ct);
            var topicId = group.TopicId;
            group.TopicId = null;
            group.Status = "closed";
            group.UpdatedAt = now;
            await db.SaveChangesAsync(ct);

            await db.Topics.Where(t => t.TopicId == topicId && t.Status == "closed")
                .ExecuteUpdateAsync(update => update.SetProperty(t => t.Status, "open"), ct);
            await db.RecruitmentPosts.Where(p => p.GroupId == groupId && p.Status == "open" &&
                    db.PostsWithEffectiveStatus.Any(v => v.PostId == p.PostId && v.Status == "open"))
                .ExecuteUpdateAsync(update => update.SetProperty(p => p.Status, "closed").SetProperty(p => p.UpdatedAt, now), ct);
            await db.Invitations.Where(i => i.GroupId == groupId && i.Status == "pending")
                .ExecuteUpdateAsync(update => update.SetProperty(i => i.Status, "revoked").SetProperty(i => i.RespondedAt, now), ct);
            await db.PendingApplications.Where(c => c.Post.GroupId == groupId || c.ApplicantGroupId == groupId)
                .ExecuteUpdateAsync(update => update.SetProperty(c => c.Status, "withdrawn").SetProperty(c => c.UpdatedAt, now), ct);
        }
        else if (status == "pending_close" && remaining < 4)
        {
            await SetStatusAsync(groupId, "active", ct);
        }

        await tx.CommitAsync(ct);
        return true;
    }
    public Task UnassignOpenTasksAsync(Guid groupId, Guid userId, CancellationToken ct)
        => db.TaskAssignments
            .Where(a => a.UserId == userId && a.Task.GroupId == groupId && !a.Task.Column.IsDone)
            .ExecuteDeleteAsync(ct);

    public async Task CloseGroupAsync(Guid groupId, CancellationToken ct)
    {
        var g = await db.Groups.FirstOrDefaultAsync(x => x.GroupId == groupId, ct)
            ?? throw new NotFoundException("Không tìm thấy nhóm.");

        g.Status = "closed";
        g.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
    }

    public async Task TransferLeadershipAsync(Guid groupId, Guid currentLeaderUserId, Guid newLeaderUserId, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);

        var currentLeader = await db.GroupMembers.FirstOrDefaultAsync(x => x.GroupId == groupId && x.UserId == currentLeaderUserId && x.Status == "leader", ct)
            ?? throw new ConflictException("Người dùng hiện tại không phải trưởng nhóm của nhóm này.");

        var newLeader = await db.GroupMembers.FirstOrDefaultAsync(x => x.GroupId == groupId && x.UserId == newLeaderUserId && x.Status == "member", ct)
            ?? throw new NotFoundException("Trưởng nhóm mới phải là thành viên hiện có của nhóm.");
        currentLeader.Status = "member";
        await db.SaveChangesAsync(ct);
        newLeader.Status = "leader";
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task UpdateGroupAsync(Guid groupId, string? name, string? description, int? maxMembers, Guid? topicId, Guid? mentorId, string? skillsJson, CancellationToken ct)
    {
        var g = await db.Groups.FirstOrDefaultAsync(x => x.GroupId == groupId, ct)
            ?? throw new NotFoundException("Không tìm thấy nhóm.");

        if (name is not null) g.Name = name;
        if (description is not null) g.Description = description;
        if (maxMembers.HasValue) g.MaxMembers = maxMembers.Value;
        if (topicId.HasValue) g.TopicId = topicId;
        if (mentorId is Guid id)
        {
            var existing = db.Set<GroupMentor>().Where(m => m.GroupId == groupId);
            if (!await existing.AnyAsync(m => m.UserId == id, ct))
                db.Add(new GroupMentor { GroupId = groupId, UserId = id, IsPrimary = !await existing.AnyAsync(ct) });
        }

        g.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
    }

    public async Task SetStatusAsync(Guid groupId, string newStatus, CancellationToken ct)
    {
        var g = await db.Groups.FirstOrDefaultAsync(x => x.GroupId == groupId, ct)
            ?? throw new NotFoundException("Không tìm thấy nhóm.");
        g.Status = newStatus;
        g.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<GroupMemberRoleDto>> ListMemberRolesAsync(Guid groupId, Guid memberUserId, CancellationToken ct)
    {
        var member = await FindGroupMemberAsync(groupId, memberUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy thành viên trong nhóm.");

        return await (
            from r in db.GroupMemberRoles.AsNoTracking()
            join u in db.Users.AsNoTracking() on r.AssignedBy equals u.UserId into assignedByJoin
            from assignedBy in assignedByJoin.DefaultIfEmpty()
            join gm in db.GroupMembers.AsNoTracking() on r.GroupMemberId equals gm.GroupMemberId
            join memberUser in db.Users.AsNoTracking() on gm.UserId equals memberUser.UserId
            where r.GroupMemberId == member.GroupMemberId
            orderby r.RoleName
            select new GroupMemberRoleDto(
                r.GroupMemberRoleId,
                r.GroupMemberId,
                memberUser.UserId,
                memberUser.DisplayName ?? string.Empty,
                r.RoleName,
                r.AssignedBy,
                assignedBy != null ? assignedBy.DisplayName : null,
                r.AssignedAt)).ToListAsync(ct);
    }

    public async Task AddMemberRoleAsync(Guid groupId, Guid memberUserId, Guid assignedByUserId, string roleName, CancellationToken ct)
    {
        var name = NormalizeRole(roleName);
        if (string.IsNullOrWhiteSpace(name))
            throw new BadRequestException("Vui lòng cung cấp roleName.");

        var member = await FindGroupMemberAsync(groupId, memberUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy thành viên trong nhóm.");

        await using var tx = await db.BeginOwnedTransactionAsync(ct);

        var existing = await db.GroupMemberRoles
            .Where(r => r.GroupMemberId == member.GroupMemberId)
            .ToListAsync(ct);
        if (existing.Count > 0)
            db.GroupMemberRoles.RemoveRange(existing);

        db.GroupMemberRoles.Add(new GroupMemberRole
        {
            GroupMemberRoleId = Guid.NewGuid(),
            GroupMemberId = member.GroupMemberId,
            RoleName = name,
            AssignedBy = assignedByUserId,
            AssignedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task RemoveMemberRoleAsync(Guid groupId, Guid memberUserId, string roleName, CancellationToken ct)
    {
        var name = NormalizeRole(roleName);
        if (string.IsNullOrWhiteSpace(name))
            throw new BadRequestException("Vui lòng cung cấp roleName.");

        var member = await FindGroupMemberAsync(groupId, memberUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy thành viên trong nhóm.");

        var role = await db.GroupMemberRoles
            .FirstOrDefaultAsync(r => r.GroupMemberId == member.GroupMemberId && r.RoleName == name, ct);

        if (role is null)
            throw new NotFoundException("Thành viên không có vai trò này.");

        db.GroupMemberRoles.Remove(role);
        await db.SaveChangesAsync(ct);
    }

    public async Task ReplaceMemberRolesAsync(Guid groupId, Guid memberUserId, Guid assignedByUserId, IReadOnlyCollection<string> roleNames, CancellationToken ct)
    {
        var member = await FindGroupMemberAsync(groupId, memberUserId, ct)
            ?? throw new NotFoundException("Không tìm thấy thành viên trong nhóm.");

        var normalized = roleNames?
            .Select(NormalizeRole)
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList() ?? new List<string>();

        if (normalized.Count > 1)
            throw new BadRequestException("Mỗi thành viên chỉ được gán một vai trò.");

        await using var tx = await db.BeginOwnedTransactionAsync(ct);

        var existing = await db.GroupMemberRoles
            .Where(r => r.GroupMemberId == member.GroupMemberId)
            .ToListAsync(ct);

        if (existing.Count > 0)
            db.GroupMemberRoles.RemoveRange(existing);

        if (normalized.Count == 1)
        {
            db.GroupMemberRoles.Add(new GroupMemberRole
            {
                GroupMemberRoleId = Guid.NewGuid(),
                GroupMemberId = member.GroupMemberId,
                RoleName = normalized[0],
                AssignedBy = assignedByUserId,
                AssignedAt = DateTime.UtcNow
            });
        }

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private static string NormalizeRole(string roleName)
        => roleName?.Trim() ?? string.Empty;

    private static bool IsActiveStatus(string status)
        => string.Equals(status, "member", StringComparison.OrdinalIgnoreCase)
           || string.Equals(status, "leader", StringComparison.OrdinalIgnoreCase);

    private async Task UpdateGroupSkillsFromActiveMembersAsync(Guid groupId, CancellationToken ct)
    {
        var skillJsons = await (
            from m in db.GroupMembers.AsNoTracking()
            join u in db.Users.AsNoTracking() on m.UserId equals u.UserId
            where m.GroupId == groupId && (m.Status == "member" || m.Status == "leader")
            select u.Skills
        ).ToListAsync(ct);

        var tokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in skillJsons)
        {
            foreach (var token in ExtractSkillTokens(raw))
                tokens.Add(token);
        }

        var group = await db.Groups.FirstOrDefaultAsync(x => x.GroupId == groupId, ct);
        if (group is null) return;

        var ordered = tokens
            .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
            .ToList();

        group.Skills = ordered.Count > 0 ? JsonSerializer.Serialize(ordered) : null;
        group.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    private static IReadOnlyList<string> ExtractSkillTokens(string? rawJson)
    {
        var tokens = new List<string>();
        if (string.IsNullOrWhiteSpace(rawJson))
            return tokens;

        try
        {
            using var doc = JsonDocument.Parse(rawJson);
            var root = doc.RootElement;
            switch (root.ValueKind)
            {
                case JsonValueKind.Array:
                    foreach (var el in root.EnumerateArray())
                    {
                        if (el.ValueKind == JsonValueKind.String)
                            tokens.AddRange(TokenizeString(el.GetString()));
                    }
                    break;
                case JsonValueKind.String:
                    tokens.AddRange(TokenizeString(root.GetString()));
                    break;
                case JsonValueKind.Object:
                    if (root.TryGetProperty("skill_tags", out var skillTags) && skillTags.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var el in skillTags.EnumerateArray())
                            if (el.ValueKind == JsonValueKind.String)
                                tokens.AddRange(TokenizeString(el.GetString()));
                    }
                    else if (root.TryGetProperty("skills", out var skillsArr) && skillsArr.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var el in skillsArr.EnumerateArray())
                            if (el.ValueKind == JsonValueKind.String)
                                tokens.AddRange(TokenizeString(el.GetString()));
                    }
                    else if (root.TryGetProperty("primary_role", out var primaryRole) && primaryRole.ValueKind == JsonValueKind.String)
                    {
                        tokens.AddRange(TokenizeString(primaryRole.GetString()));
                    }
                    break;
            }
        }
        catch (JsonException)
        {
            return tokens;
        }

        return tokens;
    }

    private static IEnumerable<string> TokenizeString(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            yield break;

        var separators = new[] { ',', ';', '/', '|', '\n', '\r' };
        var segments = value.Split(separators, StringSplitOptions.RemoveEmptyEntries);
        foreach (var segment in segments)
        {
            var trimmed = segment.Trim();
            if (!string.IsNullOrWhiteSpace(trimmed))
                yield return trimmed;
        }
    }

    public async Task RefreshSkillsForMemberAsync(Guid userId, CancellationToken ct)
    {
        var groupIds = await db.GroupMembers.AsNoTracking()
            .Where(m => m.UserId == userId && (m.Status == "member" || m.Status == "leader"))
            .Select(m => m.GroupId)
            .Distinct()
            .ToListAsync(ct);

        foreach (var groupId in groupIds)
        {
            await UpdateGroupSkillsFromActiveMembersAsync(groupId, ct);
        }
    }
}
