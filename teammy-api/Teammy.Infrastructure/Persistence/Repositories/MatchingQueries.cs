using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MatchingQueries(AppDbContext db) : IMatchingQueries
{
    private static readonly string[] ActiveMemberStatuses = ["leader", "member"];

    public async Task<MatchStudent?> GetStudentAsync(Guid userId, CancellationToken ct)
        => await db.Users.AsNoTracking()
            .Where(u => u.UserId == userId)
            .Select(u => new MatchStudent(u.UserId, u.DisplayName, u.AvatarUrl, u.MajorId, u.Skills, u.SkillLevels,
                u.DesiredPosition == null ? null : u.DesiredPosition.PositionName))
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<MatchStudent>> ListActiveMembersAsync(Guid groupId, CancellationToken ct)
        => await db.GroupMembers.AsNoTracking()
            .Where(m => m.GroupId == groupId && ActiveMemberStatuses.Contains(m.Status))
            .Select(m => new MatchStudent(m.User.UserId, m.User.DisplayName, m.User.AvatarUrl, m.User.MajorId,
                m.User.Skills, m.User.SkillLevels,
                m.User.DesiredPosition == null ? null : m.User.DesiredPosition.PositionName))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<MatchStudent>> ListUnassignedStudentsAsync(Guid semesterId, Guid? majorId, CancellationToken ct)
    {
        var pool = db.VwStudentsPools.AsNoTracking()
            .Where(p => p.SemesterId == semesterId && p.UserId != null);
        if (majorId.HasValue) pool = pool.Where(p => p.MajorId == majorId);

        return await (from p in pool
                      join u in db.Users.AsNoTracking() on p.UserId equals u.UserId
                      orderby u.DisplayName, u.UserId
                      select new MatchStudent(u.UserId, u.DisplayName, u.AvatarUrl, u.MajorId, u.Skills, u.SkillLevels,
                          p.DesiredPositionName))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<OpenPostRequirement>> ListOpenPostRequirementsAsync(Guid semesterId, Guid majorId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return await db.RecruitmentPosts.AsNoTracking()
            .Where(p => p.SemesterId == semesterId && p.PostType == "group_hiring" && p.Status == "open"
                && p.GroupId != null && p.MajorId == majorId
                && (p.ApplicationDeadline == null || p.ApplicationDeadline > now)
                && p.Group!.Status != "closed" && p.Group.Status != "pending_close"
                && p.Group.GroupMembers.Count(m => ActiveMemberStatuses.Contains(m.Status)) < p.Group.MaxMembers)
            .Select(p => new OpenPostRequirement(p.PostId, p.GroupId!.Value, p.MajorId, p.RequiredSkills, p.RequiredSkillSpecs))
            .ToListAsync(ct);
    }

    public async Task<OpenPostRequirement?> GetPostRequirementAsync(Guid postId, CancellationToken ct)
        => await db.RecruitmentPosts.AsNoTracking()
            .Where(p => p.PostId == postId && p.GroupId != null)
            .Select(p => new OpenPostRequirement(p.PostId, p.GroupId!.Value, p.MajorId, p.RequiredSkills, p.RequiredSkillSpecs))
            .FirstOrDefaultAsync(ct);

    public async Task<OpenPostRequirement?> GetOpenPostOfGroupAsync(Guid groupId, CancellationToken ct)
        => await db.RecruitmentPosts.AsNoTracking()
            .Where(p => p.GroupId == groupId && p.PostType == "group_hiring" && p.Status == "open")
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new OpenPostRequirement(p.PostId, p.GroupId!.Value, p.MajorId, p.RequiredSkills, p.RequiredSkillSpecs))
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<MatchTopic>> ListOpenTopicsAsync(Guid semesterId, Guid majorId, CancellationToken ct)
        => await db.Topics.AsNoTracking()
            .Where(t => t.SemesterId == semesterId && t.MajorId == majorId && t.Status == "open")
            .Select(t => new MatchTopic(t.TopicId, t.Title, t.Description, t.Skills))
            .ToListAsync(ct);
}
