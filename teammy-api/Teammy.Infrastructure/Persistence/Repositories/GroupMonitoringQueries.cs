using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupMonitoringQueries(AppDbContext db) : IGroupMonitoringQueries
{
    public async Task<IReadOnlyList<GroupMonitoringSnapshot>> ListOpenGroupSnapshotsAsync(Guid semesterId, DateTime utcNow, CancellationToken ct)
        => await db.Groups.AsNoTracking()
            .Where(group => group.SemesterId == semesterId && group.Status != "closed")
            .OrderBy(group => group.Name).ThenBy(group => group.GroupId)
            .Select(group => new GroupMonitoringSnapshot(group.GroupId, group.Name, group.Status, group.CreatedAt,
                group.Tasks.Count(task => task.DueDate < utcNow && !task.Column.IsDone),
                group.Milestones.Count(milestone => milestone.Status == "slipped"),
                group.GroupFeedbacks.Max(feedback => (DateTime?)feedback.CreatedAt),
                group.GroupMembers.Count(member => member.Status == "member" || member.Status == "leader"),
                group.MaxMembers, group.TopicId != null, group.Mentors.Any(),
                group.GroupMembers.Count(member => (member.Status == "member" || member.Status == "leader") && !member.User.IsActive)))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<StaleMentorInvitationDto>> ListStaleMentorInvitationsAsync(Guid semesterId,
        DateTime olderThan, DateTime utcNow, CancellationToken ct)
        => await db.Invitations.AsNoTracking()
            .Where(invitation => invitation.Group.SemesterId == semesterId && invitation.Group.Status != "closed"
                && invitation.TopicId != null && invitation.Status == "pending"
                && invitation.CreatedAt <= olderThan && (invitation.ExpiresAt == null || invitation.ExpiresAt > utcNow))
            .OrderBy(invitation => invitation.CreatedAt).ThenBy(invitation => invitation.InvitationId)
            .Select(invitation => new StaleMentorInvitationDto(invitation.InvitationId, invitation.GroupId, invitation.Group.Name,
                invitation.InviteeUser.DisplayName, invitation.Topic!.Title, invitation.CreatedAt))
            .ToListAsync(ct);

    public async Task<UnassignedStudentsPageDto> ListUnassignedStudentsAsync(Guid semesterId, int page, int pageSize,
        CancellationToken ct)
    {
        var query = from student in db.VwStudentsPools.AsNoTracking()
                    join major in db.Majors on student.MajorId equals major.MajorId into majors
                    from major in majors.DefaultIfEmpty()
                    where student.SemesterId == semesterId && student.UserId != null
                    select new
                    {
                        student.UserId,
                        student.DisplayName,
                        MajorName = major == null ? null : major.MajorName,
                        student.DesiredPositionName
                    };

        var total = await query.CountAsync(ct);
        var effectivePage = Math.Min(page, Math.Max(1, (int)Math.Ceiling((double)total / pageSize)));
        var items = await query.OrderBy(student => student.DisplayName).ThenBy(student => student.UserId)
            .Skip((effectivePage - 1) * pageSize).Take(pageSize)
            .Select(student => new UnassignedStudentDto(student.UserId!.Value, student.DisplayName ?? "",
                student.MajorName, student.DesiredPositionName))
            .ToListAsync(ct);
        return new UnassignedStudentsPageDto(items, total, effectivePage, pageSize);
    }
}
