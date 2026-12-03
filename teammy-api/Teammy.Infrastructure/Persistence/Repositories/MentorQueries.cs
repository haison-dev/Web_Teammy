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

    public Task<bool> IsActiveMentorAsync(Guid mentorId, CancellationToken ct)
        => db.Users.AnyAsync(user => user.UserId == mentorId && user.IsActive && user.UserRoles.Any(role => role.Role.Name == "mentor"), ct);

    public async Task<int> CountGroupsInSemesterAsync(Guid mentorId, Guid semesterId, Guid? excludeGroupId, CancellationToken ct)
        => (await LoadGroupCountsAsync(semesterId, excludeGroupId, ct)).GetValueOrDefault(mentorId);

    private Task<Dictionary<Guid, int>> LoadGroupCountsAsync(Guid semesterId, Guid? excludeGroupId, CancellationToken ct)
        => db.Set<Teammy.Infrastructure.Persistence.Models.GroupMentor>().AsNoTracking()
            .Where(m => m.Group.SemesterId == semesterId && m.Group.Status != "closed"
                        && (!excludeGroupId.HasValue || m.GroupId != excludeGroupId))
            .GroupBy(m => m.UserId)
            .Select(group => new { UserId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.UserId, item => item.Count, ct);
}
