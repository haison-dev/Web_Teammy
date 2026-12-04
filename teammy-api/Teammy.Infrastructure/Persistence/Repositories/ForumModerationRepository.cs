using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Moderation;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ForumModerationRepository(AppDbContext db, IGroupRepository groups,
    IGroupInterventionRepository interventions) : IForumModerationRepository
{
    public async Task<IReadOnlyList<BannedTermDto>> ListTermsAsync(bool activeOnly, CancellationToken ct)
        => await db.Set<BannedTerm>().AsNoTracking().Where(t => !activeOnly || t.IsActive)
            .OrderBy(t => t.Term).Select(t => new BannedTermDto(t.Id, t.Term, t.Language, t.Severity, t.IsActive)).ToListAsync(ct);

    public async Task<Guid> SaveTermAsync(Guid? id, SaveBannedTermRequest request, Guid actorId, CancellationToken ct)
    {
        var term = id.HasValue
            ? await db.Set<BannedTerm>().SingleOrDefaultAsync(t => t.Id == id, ct)
                ?? throw new NotFoundException("Không tìm thấy từ ngữ kiểm duyệt.")
            : new BannedTerm { Id = Guid.NewGuid(), CreatedBy = actorId, CreatedAt = DateTime.UtcNow };
        term.Term = request.Term!;
        term.Language = request.Language!;
        term.Severity = request.Severity!;
        term.IsActive = request.IsActive;
        if (!id.HasValue)
            db.Add(term);
        await db.SaveChangesAsync(ct);
        return term.Id;
    }

    public Task<string?> FindRemovalReasonAsync(Guid postId, CancellationToken ct)
        => db.UserReports.AsNoTracking().Where(r => r.TargetType == "post" && r.TargetId == postId && r.Resolution == "content_removed")
            .OrderByDescending(r => r.ResolvedAt).Select(r => r.ResolutionNote).FirstOrDefaultAsync(ct);

    public Task<ModerationTarget?> FindPostAsync(Guid id, CancellationToken ct)
        => db.RecruitmentPosts.AsNoTracking().Where(p => p.PostId == id)
            .Select(p => new ModerationTarget(p.PostId, p.SemesterId,
                p.UserId ?? db.ActivityLogs.Where(log => log.EntityId == p.PostId && log.Action == "RECRUITMENT_POST_CREATED")
                    .OrderBy(log => log.CreatedAt).Select(log => (Guid?)log.ActorId).FirstOrDefault(),
                p.Status, p.Title + "\n" + (p.Description ?? "") + "\n" + (p.PositionNeeded ?? "") + "\n" + (p.RequiredSkills ?? "")))
            .SingleOrDefaultAsync(ct);

    public async Task<Guid> AddReportAsync(Guid reporterId, Guid? targetUserId, Guid? postId, Guid? semesterId,
        string source, string reason, string snapshot, IReadOnlyList<string> terms, CancellationToken ct)
    {
        var report = new UserReport
        {
            ReportId = Guid.NewGuid(), ReporterId = reporterId, TargetType = postId.HasValue ? "post" : "user",
            TargetId = postId ?? targetUserId ?? reporterId, SemesterId = semesterId, TargetUserId = targetUserId,
            Source = source, Reason = reason, ContentSnapshot = snapshot, MatchedTerms = JsonSerializer.Serialize(terms),
            Status = "open", CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow
        };
        db.UserReports.Add(report);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException) when (source == "user")
        {
            // Unique có lọc (reporter_id, target_type, target_id) WHERE source = 'user': mỗi người báo cáo một bài một lần.
            db.UserReports.Remove(report);
            throw new ConflictException("Bạn đã báo cáo bài đăng này rồi.");
        }
        return report.ReportId;
    }

    public async Task<IReadOnlyList<ModerationReportDto>> ListReportsAsync(string? status, string? source,
        Guid? targetUserId, bool repeatOnly, int page, CancellationToken ct)
    {
        var reports = db.UserReports.AsNoTracking().Where(r => (status == null || r.Status == status)
            && (source == null || r.Source == source) && (targetUserId == null || r.TargetUserId == targetUserId));
        return await ReportRows(reports, repeatOnly, page).ToListAsync(ct);
    }

    public Task<ModerationReportDto?> FindReportAsync(Guid id, CancellationToken ct)
        => ReportRows(db.UserReports.AsNoTracking().Where(r => r.ReportId == id), repeatOnly: false, page: null)
            .SingleOrDefaultAsync(ct);

    private IQueryable<ModerationReportDto> ReportRows(IQueryable<UserReport> reports, bool repeatOnly, int? page)
    {
        var rows = from r in reports
                   join u in db.Users on r.TargetUserId equals u.UserId into users
                   from u in users.DefaultIfEmpty()
                   let count = r.TargetUserId == null ? 0 : db.UserReports.Count(other => other.TargetUserId == r.TargetUserId
                       && other.SemesterId == r.SemesterId && other.Status != "dismissed")
                   where !repeatOnly || count >= 3
                   orderby (count >= 3) descending, r.CreatedAt descending, r.ReportId
                   select new { Report = r, TargetName = u == null ? null : u.DisplayName, Count = count };
        if (page is int p)
            rows = rows.Skip((p - 1) * 25).Take(25);
        return rows.Select(x => new ModerationReportDto(x.Report.ReportId,
            x.Report.TargetType == "post" ? x.Report.TargetId : null, x.Report.TargetUserId,
            x.TargetName, x.Report.SemesterId, x.Report.Status, x.Report.Source, x.Report.Reason, x.Report.ContentSnapshot,
            x.Report.MatchedTerms, x.Report.CreatedAt, x.Report.Resolution, x.Report.ResolutionNote, x.Count));
    }

    public Task<int> CountPendingAsync(CancellationToken ct)
        => db.UserReports.CountAsync(r => r.Status == "open" || r.Status == "in_progress", ct);

    public async Task ResolveAsync(Guid id, Guid actorId, string resolution, string reason, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var status = resolution == "dismissed" ? "dismissed" : "resolved";
        var changed = await db.UserReports.Where(r => r.ReportId == id && (r.Status == "open" || r.Status == "in_progress"))
            .ExecuteUpdateAsync(set => set.SetProperty(r => r.Status, status).SetProperty(r => r.Resolution, resolution)
                .SetProperty(r => r.ResolutionNote, reason).SetProperty(r => r.ResolvedBy, actorId)
                .SetProperty(r => r.ResolvedAt, now).SetProperty(r => r.UpdatedAt, now), ct);
        if (changed == 0)
            throw new ConflictException("Báo cáo đã được xử lý.");
    }

    public async Task RemovePostAsync(Guid id, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        if (await db.RecruitmentPosts.Where(p => p.PostId == id)
            .ExecuteUpdateAsync(set => set.SetProperty(p => p.Status, "removed").SetProperty(p => p.UpdatedAt, now), ct) == 0)
            throw new NotFoundException("Bài đăng không còn tồn tại.");
        await db.Candidates.Where(c => c.PostId == id && c.Status == "pending")
            .ExecuteUpdateAsync(set => set.SetProperty(c => c.Status, "rejected").SetProperty(c => c.UpdatedAt, now), ct);
    }

    public async Task<Guid> AddSanctionAsync(Guid userId, Guid actorId, Guid reportId, string type, string reason,
        DateTime? endsAt, CancellationToken ct)
    {
        var sanction = new UserSanction { Id = Guid.NewGuid(), UserId = userId, CreatedBy = actorId, ReportId = reportId,
            Type = type, Reason = reason, StartsAt = DateTime.UtcNow, EndsAt = endsAt };
        db.Add(sanction);
        await db.SaveChangesAsync(ct);
        return sanction.Id;
    }

    public async Task<IReadOnlyList<AccountSanctionDto>> ListSanctionsAsync(Guid userId, CancellationToken ct)
        => await ProjectSanctions(Sanctions(userId).Take(100)).ToListAsync(ct);

    public Task<AccountSanctionDto?> FindActiveLockAsync(Guid userId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return ProjectSanctions(Sanctions(userId).Where(s => s.Type == "lock" && s.RevokedAt == null
            && (s.EndsAt == null || s.EndsAt > now))).FirstOrDefaultAsync(ct);
    }

    private IQueryable<UserSanction> Sanctions(Guid userId)
        => db.Set<UserSanction>().AsNoTracking().Where(s => s.UserId == userId).OrderByDescending(s => s.StartsAt);

    private static IQueryable<AccountSanctionDto> ProjectSanctions(IQueryable<UserSanction> sanctions)
        => sanctions.Select(s => new AccountSanctionDto(s.Id, s.UserId, s.Type, s.Reason, s.StartsAt, s.EndsAt, s.RevokedAt));

    public async Task RevokeLockAsync(Guid id, Guid actorId, string reason, bool actorIsAdmin, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var changed = await db.Set<UserSanction>().Where(s => s.Id == id && s.Type == "lock" && s.RevokedAt == null
                && (s.EndsAt == null || s.EndsAt > now)
                && (actorIsAdmin || db.UserRoles.Any(r => r.UserId == s.CreatedBy && r.Role.Name == "moderator")))
            .ExecuteUpdateAsync(set => set.SetProperty(s => s.RevokedAt, now).SetProperty(s => s.RevokedBy, actorId)
                .SetProperty(s => s.RevokeReason, reason), ct);
        if (changed == 0)
            throw new ConflictException("Không tìm thấy lệnh khóa đang hiệu lực mà bạn được phép mở.");
    }

    public async Task<IReadOnlyList<Guid>> ReleaseCurrentSeatAsync(Guid userId, CancellationToken ct)
    {
        var groupIds = await db.GroupMembers.AsNoTracking().Where(m => m.UserId == userId
                && (m.Status == "member" || m.Status == "leader") && m.Group.Status != "closed")
            .OrderBy(m => m.GroupId).Select(m => m.GroupId).ToListAsync(ct);
        var affected = new List<Guid>();
        foreach (var groupId in groupIds)
        {
            var status = await groups.LockGroupStatusAsync(groupId, ct);
            if (status is null or "closed")
                continue;
            var members = await db.GroupMembers.Where(m => m.GroupId == groupId && (m.Status == "member" || m.Status == "leader"))
                .OrderBy(m => m.JoinedAt).ThenBy(m => m.UserId).ToListAsync(ct);
            var member = members.Find(m => m.UserId == userId);
            if (member is null)
                continue;
            affected.Add(groupId);
            await groups.UnassignOpenTasksAsync(groupId, userId, ct);
            if (members.Count == 1)
            {
                await interventions.DissolveAsync(groupId, ct);
                continue;
            }
            var wasLeader = member.Status == "leader";
            member.Status = "removed";
            member.LeftAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
            if (wasLeader)
            {
                members.First(m => m.UserId != userId).Status = "leader";
                await db.SaveChangesAsync(ct);
            }
            if (status == "pending_close" && members.Count <= 4)
                await groups.SetStatusAsync(groupId, "active", ct);
            await groups.RefreshSkillsForMemberAsync(members.First(m => m.UserId != userId).UserId, ct);
        }
        return affected;
    }
}
