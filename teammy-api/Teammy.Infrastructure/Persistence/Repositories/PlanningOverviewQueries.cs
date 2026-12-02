using Microsoft.EntityFrameworkCore;
using Teammy.Application.Announcements.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class PlanningOverviewQueries(AppDbContext db) : IPlanningOverviewQueries
{
    public async Task<IReadOnlyList<UnassignedStudentSnapshot>> ListUnassignedStudentsAsync(Guid semesterId, Guid? majorId, CancellationToken ct)
    {
        var query = db.vw_students_pools
            .AsNoTracking()
            .Where(x => x.semester_id == semesterId);

        if (majorId.HasValue)
            query = query.Where(x => x.major_id == majorId);

        var rows = await query.ToListAsync(ct);
        return rows
            .Where(r => r.user_id.HasValue && r.major_id.HasValue)
            .Select(r => new UnassignedStudentSnapshot(
                r.user_id!.Value,
                r.display_name ?? string.Empty,
                r.major_id!.Value,
                r.primary_role,
                r.skills))
            .ToList();
    }

    public async Task<IReadOnlyList<GroupOverviewSnapshot>> ListGroupsWithoutTopicAsync(Guid semesterId, CancellationToken ct)
        => await db.groups.AsNoTracking()
            .Where(g => g.semester_id == semesterId && g.topic_id == null)
            .Select(g => new GroupOverviewSnapshot(
                g.group_id,
                g.major_id,
                g.name,
                g.description,
                g.max_members,
                db.group_members.Count(m => m.group_id == g.group_id
                    && (m.status == "leader" || m.status == "member" || m.status == "pending")),
                g.topic_id,
                g.mentor_id,
                g.status))
            .ToListAsync(ct);
}
