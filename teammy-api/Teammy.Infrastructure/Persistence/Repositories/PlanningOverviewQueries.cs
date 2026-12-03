using Microsoft.EntityFrameworkCore;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class PlanningOverviewQueries(AppDbContext db) : IPlanningOverviewQueries
{
    public async Task<IReadOnlyList<UnassignedStudentSnapshot>> ListUnassignedStudentsAsync(Guid semesterId, Guid? majorId, CancellationToken ct)
    {
        var query = db.VwStudentsPools
            .AsNoTracking()
            .Where(x => x.SemesterId == semesterId);

        if (majorId.HasValue)
            query = query.Where(x => x.MajorId == majorId);

        var rows = await query.ToListAsync(ct);
        return rows
            .Where(r => r.UserId.HasValue && r.MajorId.HasValue)
            .Select(r => new UnassignedStudentSnapshot(
                r.UserId!.Value,
                r.DisplayName ?? string.Empty,
                r.MajorId!.Value,
                r.PrimaryRole,
                r.Skills))
            .ToList();
    }

    public async Task<IReadOnlyList<GroupOverviewSnapshot>> ListGroupsWithoutTopicAsync(Guid semesterId, CancellationToken ct)
        => await db.Groups.AsNoTracking()
            .Where(g => g.SemesterId == semesterId && g.TopicId == null)
            .Select(g => new GroupOverviewSnapshot(
                g.GroupId,
                g.MajorId,
                g.Name,
                g.Description,
                g.MaxMembers,
                db.GroupMembers.Count(m => m.GroupId == g.GroupId
                    && (m.Status == "leader" || m.Status == "member" || m.Status == "pending")),
                g.TopicId,
                g.Mentors.Where(m => m.IsPrimary).Select(m => (Guid?)m.UserId).FirstOrDefault(),
                g.Status))
            .ToListAsync(ct);
}
