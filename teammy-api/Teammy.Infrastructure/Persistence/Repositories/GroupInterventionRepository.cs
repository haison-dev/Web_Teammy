using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class GroupInterventionRepository(AppDbContext db) : IGroupInterventionRepository
{
    private static readonly string[] ActiveStatuses = ["pending", "member", "leader"];

    public async Task<GroupDissolveOutcome> DissolveAsync(Guid groupId, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        var now = DateTime.UtcNow;
        var group = await FindGroupAsync(groupId, ct);

        var released = await ReleaseTopicAsync(group, ct);
        var members = await db.GroupMembers
            .Where(m => m.GroupId == groupId && ActiveStatuses.Contains(m.Status))
            .ToListAsync(ct);
        foreach (var member in members)
        {
            member.Status = "removed";
            member.LeftAt = now;
        }

        group.Status = "closed";
        group.UpdatedAt = now;
        await db.SaveChangesAsync(ct);

        var revoked = await CloseGroupRequestsAsync(groupId, now, ct);
        await tx.CommitAsync(ct);
        return new GroupDissolveOutcome(members.Select(m => m.UserId).ToList(), released, revoked);
    }

    public async Task<GroupMergeOutcome> MergeAsync(Guid sourceGroupId, Guid keepGroupId, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        var now = DateTime.UtcNow;
        var source = await FindGroupAsync(sourceGroupId, ct);
        var keep = await FindGroupAsync(keepGroupId, ct);

        if (await db.Semesters.AnyAsync(s => s.SemesterId == keep.SemesterId && s.IsActive, ct))
        {
            var majors = await db.GroupMembers
                .Where(m => (m.GroupId == sourceGroupId || m.GroupId == keepGroupId)
                    && (m.Status == "leader" || m.Status == "member"))
                .Select(m => m.User.MajorId).Distinct().ToListAsync(ct);
            if (majors.Contains(null) || majors.Count > 1 || (majors.Count == 0 && keep.MajorId is null))
                throw new ConflictException("Không xác định được chuyên ngành chung của thành viên hai nhóm.");
            if (majors.Count == 1)
            {
                var common = majors[0];
                if ((keep.MajorId.HasValue && keep.MajorId != common) || (source.MajorId.HasValue && source.MajorId != common))
                    throw new ConflictException("Chuyên ngành của thành viên không khớp với nhóm.");
                keep.MajorId = common;
            }
        }

        var members = await db.GroupMembers
            .Where(m => m.GroupId == sourceGroupId && ActiveStatuses.Contains(m.Status))
            .ToListAsync(ct);
        // Dòng pending chưa phải thành viên: không chuyển, chỉ đóng cùng nhóm nguồn để không vượt sĩ số.
        foreach (var member in members)
        {
            if (member.Status == "pending")
            {
                member.Status = "removed";
                member.LeftAt = now;
                continue;
            }
            member.GroupId = keepGroupId;
            member.Status = "member";
        }
        await db.SaveChangesAsync(ct);
        members = members.Where(m => m.Status == "member").ToList();

        var movedTasks = await MoveWorkspaceAsync(sourceGroupId, keepGroupId, ct);
        var (topicMoved, released) = await MoveOrReleaseTopicAsync(source, keep, ct);

        source.Status = "closed";
        source.UpdatedAt = now;
        await db.SaveChangesAsync(ct);

        var revoked = await CloseGroupRequestsAsync(sourceGroupId, now, ct);
        await tx.CommitAsync(ct);
        return new GroupMergeOutcome(members.Select(m => m.UserId).ToList(), topicMoved, released, movedTasks, revoked);
    }

    public async Task<Guid?> SetTopicAsync(Guid groupId, Guid? topicId, CancellationToken ct)
    {
        var group = await FindGroupAsync(groupId, ct);
        if (group.TopicId == topicId)
            throw new ConflictException(topicId.HasValue ? "Nhóm đã giữ đề tài này." : "Nhóm chưa có đề tài để nhả.");

        Topic? topic = null;
        if (topicId is Guid id)
        {
            topic = await db.Topics.FromSqlInterpolated($"SELECT * FROM teammy.topics WITH (UPDLOCK, HOLDLOCK) WHERE topic_id = {id}")
                .SingleOrDefaultAsync(ct) ?? throw new NotFoundException("Không tìm thấy đề tài.");
            if (topic.SemesterId != group.SemesterId)
                throw new ConflictException("Đề tài phải cùng học kỳ với nhóm.");
            if (topic.MajorId.HasValue && topic.MajorId != group.MajorId)
                throw new ConflictException("Đề tài phải cùng chuyên ngành với nhóm.");
            if (topic.Status != "open" || await db.Groups.AnyAsync(g => g.TopicId == id, ct))
                throw new ConflictException("Đề tài không còn mở để gán.");
        }

        var released = await ReleaseTopicAsync(group, ct);
        group.TopicId = topicId;
        group.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        if (topic is not null)
        {
            topic.Status = "closed";
            await db.SaveChangesAsync(ct);
        }
        return released;
    }

    public async Task SetMentorsAsync(Guid groupId, IReadOnlyList<Guid> mentorIds, CancellationToken ct)
    {
        var group = await FindGroupAsync(groupId, ct);
        await db.Set<GroupMentor>().Where(m => m.GroupId == groupId).ExecuteDeleteAsync(ct);
        db.AddRange(mentorIds.Select((id, index) => new GroupMentor { GroupId = groupId, UserId = id, IsPrimary = index == 0 }));
        group.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<(Guid InvitationId, Guid InviteeUserId, Guid GroupId)>> RevokeMentorInvitationsAsync(
        Guid groupId, Guid? assignedTopicId, CancellationToken ct)
    {
        var invitations = await db.Invitations.Where(i => i.Status == "pending" && i.TopicId != null
            && (i.GroupId == groupId || (assignedTopicId.HasValue && i.TopicId == assignedTopicId))).ToListAsync(ct);
        var revoked = new List<(Guid, Guid, Guid)>();
        var now = DateTime.UtcNow;
        foreach (var invitation in invitations)
        {
            var updated = await db.Invitations.Where(i => i.InvitationId == invitation.InvitationId && i.Status == "pending")
                .ExecuteUpdateAsync(update => update.SetProperty(i => i.Status, "revoked").SetProperty(i => i.RespondedAt, now), ct);
            if (updated > 0)
                revoked.Add((invitation.InvitationId, invitation.InviteeUserId, invitation.GroupId));
        }
        return revoked;
    }

    private async Task<Group> FindGroupAsync(Guid groupId, CancellationToken ct)
        => await db.Groups.FirstOrDefaultAsync(g => g.GroupId == groupId, ct)
            ?? throw new NotFoundException("Không tìm thấy nhóm.");

    // Nhả đề tài về trạng thái mở và bỏ liên kết, vì mỗi đề tài chỉ thuộc một nhóm.
    private async Task<Guid?> ReleaseTopicAsync(Group group, CancellationToken ct)
    {
        if (group.TopicId is not Guid topicId)
            return null;

        group.TopicId = null;
        await db.SaveChangesAsync(ct);
        await db.Topics.Where(t => t.TopicId == topicId && t.Status == "closed")
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.Status, "open"), ct);
        return topicId;
    }

    // Nhóm giữ lại chưa có đề tài thì nhận đề tài và mentor của nhóm nguồn; đã có thì đề tài của nhóm nguồn được nhả.
    private async Task<(bool Moved, Guid? Released)> MoveOrReleaseTopicAsync(Group source, Group keep, CancellationToken ct)
    {
        if (source.TopicId is not Guid topicId)
            return (false, null);

        if (keep.TopicId is not null)
            return (false, await ReleaseTopicAsync(source, ct));

        // Khóa dòng đề tài để không nhóm nào khác giành được nó trong lúc nhả tạm.
        await db.Topics.FromSqlInterpolated($"SELECT * FROM teammy.topics WITH (UPDLOCK, HOLDLOCK) WHERE topic_id = {topicId}").AsNoTracking().SingleAsync(ct);
        // Trigger chỉ cho gắn đề tài đang mở, nên nhả tạm rồi đóng lại sau khi gắn vào nhóm giữ lại.
        source.TopicId = null;
        await db.SaveChangesAsync(ct);
        await db.Topics.Where(t => t.TopicId == topicId && t.Status == "closed")
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.Status, "open"), ct);
        keep.TopicId = topicId;
        var mentors = await db.Set<GroupMentor>().AsNoTracking().Where(m => m.GroupId == source.GroupId)
            .OrderByDescending(m => m.IsPrimary).ThenBy(m => m.UserId).Select(m => m.UserId).ToListAsync(ct);
        await db.Set<GroupMentor>().Where(m => m.GroupId == keep.GroupId).ExecuteDeleteAsync(ct);
        db.AddRange(mentors.Select((id, index) => new GroupMentor { GroupId = keep.GroupId, UserId = id, IsPrimary = index == 0 }));
        keep.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await db.Topics.Where(t => t.TopicId == topicId && t.Status == "open")
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.Status, "closed"), ct);
        return (true, null);
    }

    private async Task<int> MoveWorkspaceAsync(Guid sourceGroupId, Guid keepGroupId, CancellationToken ct)
    {
        var tasks = await db.Tasks.Where(t => t.GroupId == sourceGroupId)
            .Select(t => new { Task = t, t.Column.ColumnName, t.Column.IsDone, BoardGroupId = t.Column.Board.GroupId })
            .ToListAsync(ct);
        if (tasks.Count > 0)
        {
            var targets = await db.Columns.AsNoTracking().Where(c => c.Board.GroupId == keepGroupId)
                .OrderBy(c => c.Position).ThenBy(c => c.ColumnId).ToListAsync(ct);

            foreach (var source in tasks.GroupBy(t => new { t.BoardGroupId, t.ColumnName, t.IsDone }))
            {
                if (source.Key.BoardGroupId != sourceGroupId)
                    throw new ConflictException("Có công việc nằm ngoài bảng của nhóm nguồn. Vui lòng kiểm tra trước khi gộp.");

                var compatible = targets.Where(c => c.IsDone == source.Key.IsDone);
                var target = compatible.FirstOrDefault(c => string.Equals(c.ColumnName, source.Key.ColumnName, StringComparison.OrdinalIgnoreCase))
                    ?? compatible.FirstOrDefault();
                if (target is null)
                {
                    var state = source.Key.IsDone ? "đã hoàn thành" : "chưa hoàn thành";
                    throw new ConflictException($"Nhóm giữ lại cần có cột {state} để nhận công việc từ cột '{source.Key.ColumnName}'.");
                }

                foreach (var row in source)
                {
                    row.Task.GroupId = keepGroupId;
                    row.Task.ColumnId = target.ColumnId;
                }
            }
            await db.SaveChangesAsync(ct);
        }

        await db.BacklogItems.Where(b => b.GroupId == sourceGroupId)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.GroupId, keepGroupId), ct);
        await db.Milestones.Where(m => m.GroupId == sourceGroupId)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.GroupId, keepGroupId), ct);
        return tasks.Count;
    }

    // Thu hồi lời mời đang chờ và từ chối đơn ứng tuyển còn chờ vào các bài tuyển của nhóm.
    private async Task<IReadOnlyList<(Guid InvitationId, Guid InviteeUserId)>> CloseGroupRequestsAsync(Guid groupId, DateTime now, CancellationToken ct)
    {
        var invitations = await db.Invitations.Where(i => i.GroupId == groupId && i.Status == "pending").ToListAsync(ct);
        foreach (var invitation in invitations)
        {
            invitation.Status = "revoked";
            invitation.RespondedAt = now;
        }

        var postIds = db.RecruitmentPosts.Where(p => p.GroupId == groupId).Select(p => p.PostId);
        await db.PendingApplications.Where(c => postIds.Contains(c.PostId))
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.Status, "rejected").SetProperty(c => c.UpdatedAt, now), ct);
        // Đơn và lời mời do chính nhóm này gửi đi (qua bài hồ sơ của sinh viên) cũng phải rút.
        await db.PendingApplications.Where(c => c.ApplicantGroupId == groupId)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.Status, "withdrawn").SetProperty(c => c.UpdatedAt, now), ct);
        await db.SaveChangesAsync(ct);
        return invitations.Select(i => (i.InvitationId, i.InviteeUserId)).ToList();
    }
}
