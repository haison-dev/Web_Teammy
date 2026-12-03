using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Mentors.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class MentorQueries(AppDbContext db) : IMentorQueries
{
    public async Task<IReadOnlyList<MentorDirectoryRow>> ListDirectoryAsync(Guid semesterId, CancellationToken ct)
    {
        var mentors = await db.Users.AsNoTracking()
            .Where(u => u.IsActive && u.UserRoles.Any(r => r.Role.Name == "mentor"))
            .Select(u => new
            {
                u.UserId,
                u.DisplayName,
                u.AvatarUrl,
                u.MajorId,
                MajorName = u.Major != null ? u.Major.MajorName : null,
                AcademicTitle = u.StaffProfile != null ? u.StaffProfile.AcademicTitle : null,
                Department = u.StaffProfile != null ? u.StaffProfile.Department : null,
                ResearchAreas = u.StaffProfile != null ? u.StaffProfile.ResearchAreas : null
            })
            .ToListAsync(ct);

        var topics = await db.Topics.AsNoTracking()
            .Where(t => t.SemesterId == semesterId)
            .Select(t => new
            {
                Topic = new MentorTopicDto(t.TopicId, t.Title, t.Status),
                MentorIds = t.Mentors.Select(m => m.UserId).ToList()
            })
            .ToListAsync(ct);

        var groupCounts = await LoadGroupCountsAsync(semesterId, excludeGroupId: null, ct);

        return mentors
            .Select(m => new MentorDirectoryRow(
                m.UserId,
                m.DisplayName,
                m.AvatarUrl,
                m.AcademicTitle,
                m.Department,
                m.MajorId,
                m.MajorName,
                GroupReadOnlyQueries.ParseSkills(m.ResearchAreas) ?? [],
                topics.Where(t => t.MentorIds.Contains(m.UserId)).Select(t => t.Topic).OrderBy(t => t.Title).ToList(),
                groupCounts.GetValueOrDefault(m.UserId)))
            .ToList();
    }

    public async Task<IReadOnlyList<MentorWorkloadDto>> ListAtCapacityAsync(Guid semesterId, int maxGroups, CancellationToken ct)
    {
        var counts = await LoadGroupCountsAsync(semesterId, excludeGroupId: null, ct);
        var mentorIds = counts.Where(item => item.Value >= maxGroups).Select(item => item.Key).ToArray();
        if (mentorIds.Length == 0)
            return [];

        var mentors = await db.Users.AsNoTracking()
            .Where(user => user.IsActive && mentorIds.Contains(user.UserId) && user.UserRoles.Any(link => link.Role.Name == "mentor"))
            .Select(user => new { user.UserId, user.DisplayName })
            .ToListAsync(ct);

        return mentors.Select(user => new MentorWorkloadDto(user.UserId, user.DisplayName, counts[user.UserId]))
            .OrderByDescending(mentor => mentor.GroupCount).ThenBy(mentor => mentor.DisplayName).ToList();
    }

    public async Task<int> CountGroupsInSemesterAsync(Guid mentorId, Guid semesterId, Guid? excludeGroupId, CancellationToken ct)
        => (await LoadGroupCountsAsync(semesterId, excludeGroupId, ct)).GetValueOrDefault(mentorId);

    // Mentor chính nằm ở MentorId, đồng mentor ở MentorIds; một nhóm chỉ tính một lần cho mỗi mentor.
    private async Task<Dictionary<Guid, int>> LoadGroupCountsAsync(Guid semesterId, Guid? excludeGroupId, CancellationToken ct)
    {
        var groups = await db.Groups.AsNoTracking()
            .Where(g => g.SemesterId == semesterId && g.Status != "closed"
                        && (g.MentorId != null || g.MentorIds != null)
                        && (excludeGroupId == null || g.GroupId != excludeGroupId))
            .Select(g => new { g.MentorId, g.MentorIds })
            .ToListAsync(ct);

        var counts = new Dictionary<Guid, int>();
        foreach (var g in groups)
        {
            var ids = new HashSet<Guid>(g.MentorIds ?? []);
            if (g.MentorId is Guid mentorId) ids.Add(mentorId);
            foreach (var id in ids)
                counts[id] = counts.GetValueOrDefault(id) + 1;
        }
        return counts;
    }
}
