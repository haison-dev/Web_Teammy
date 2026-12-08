using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class RecruitmentPostRepository(AppDbContext db) : IRecruitmentPostRepository
{
    public async Task<Guid> CreateRecruitmentPostAsync(Guid semesterId, string postType, Guid? groupId, Guid? userId, Guid? majorId, string title, string? description, string? positionNeeded, string? requiredSkillsJson, DateTime? applicationDeadline, CancellationToken ct)
    {
        var post = new RecruitmentPost
        {
            PostId = Guid.NewGuid(),
            SemesterId = semesterId,
            PostType = postType,
            GroupId = groupId,
            UserId = userId,
            MajorId = majorId,
            Title = title,
            Description = description,
            PositionNeeded = positionNeeded,
            RequiredSkills = requiredSkillsJson,
            Status = "open",
            ApplicationDeadline = applicationDeadline,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        db.RecruitmentPosts.Add(post);
        await db.SaveChangesAsync(ct);
        return post.PostId;
    }

    public async Task<Guid> CreateApplicationAsync(Guid postId, Guid? applicantUserId, Guid? applicantGroupId, Guid appliedByUserId, string? message, CancellationToken ct)
    {
        var c = new Candidate
        {
            CandidateId = Guid.NewGuid(),
            PostId = postId,
            ApplicantUserId = applicantUserId,
            ApplicantGroupId = applicantGroupId,
            AppliedByUserId = appliedByUserId,
            Message = message,
            Status = "pending",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        db.Candidates.Add(c);
        await db.SaveChangesAsync(ct);
        return c.CandidateId;
    }

    public async Task UpdatePostAsync(Guid postId, string? title, string? description, string? positionNeeded, string? status, string? requiredSkillsJson, DateTime? applicationDeadline, CancellationToken ct)
    {
        await using var tx = await db.BeginOwnedTransactionAsync(ct);
        var now = DateTime.UtcNow;
        var scope = db.RecruitmentPosts.Where(p => p.PostId == postId ||
            (status == "open" && p.GroupId != null && db.RecruitmentPosts.Any(target => target.PostId == postId && target.GroupId == p.GroupId)));
        await ExpiredPosts(scope, now).ExecuteUpdateAsync(set => set.SetProperty(p => p.Status, "expired")
            .SetProperty(p => p.UpdatedAt, now), ct);
        var post = db.RecruitmentPosts.Local.FirstOrDefault(p => p.PostId == postId);
        if (post is not null)
            await db.Entry(post).ReloadAsync(ct);
        post = await db.RecruitmentPosts.FirstOrDefaultAsync(x => x.PostId == postId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài đăng.");
        if (title is not null) post.Title = title;
        if (description is not null) post.Description = description;
        if (positionNeeded is not null) post.PositionNeeded = positionNeeded;
        if (requiredSkillsJson is not null) post.RequiredSkills = requiredSkillsJson;
        if (!string.IsNullOrWhiteSpace(status)) post.Status = status!;
        if (applicationDeadline.HasValue) post.ApplicationDeadline = applicationDeadline;
        post.UpdatedAt = DateTime.UtcNow;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex) when (ex.Violates(AppDbContext.OpenGroupPostIndex))
        {
            db.Entry(post).State = EntityState.Detached;
            throw new OpenGroupPostConflictException(ex);
        }
        await tx.CommitAsync(ct);
    }

    public async Task SetRequiredSkillSpecsAsync(Guid postId, string? specsJson, CancellationToken ct)
    {
        var post = await db.RecruitmentPosts.FirstOrDefaultAsync(x => x.PostId == postId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài đăng.");
        post.RequiredSkillSpecs = specsJson;
        await db.SaveChangesAsync(ct);
    }

    public async Task DeletePostAsync(Guid postId, CancellationToken ct)
    {
        var post = await db.RecruitmentPosts.FirstOrDefaultAsync(x => x.PostId == postId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài đăng.");
        db.RecruitmentPosts.Remove(post);
        await db.SaveChangesAsync(ct);
    }

    public async Task ExpireOpenPostsAsync(DateTime utcNow, CancellationToken ct)
    {
        // Qua hạn tự lập nhóm thì sinh viên không còn tự vào nhóm được nữa, nên bài đăng và đơn còn chờ cũng hết hiệu lực.
        var today = DateOnly.FromDateTime(utcNow);
        var closedSemesterIds = db.SemesterPolicies.Where(sp => sp.TeamSelfSelectEnd < today).Select(sp => sp.SemesterId);

        const int batch = 500;
        int changed;
        do
        {
            changed = await ExpiredPosts(db.RecruitmentPosts, utcNow).OrderBy(p => p.PostId).Take(batch)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, "expired").SetProperty(p => p.UpdatedAt, utcNow), ct);
        } while (changed == batch);
        do
        {
            changed = await db.Candidates.Where(c => c.Status == "pending" && closedSemesterIds.Contains(c.Post.SemesterId))
                .OrderBy(c => c.CandidateId).Take(batch)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.Status, "expired").SetProperty(c => c.UpdatedAt, utcNow), ct);
        } while (changed == batch);
    }

    private IQueryable<RecruitmentPost> ExpiredPosts(IQueryable<RecruitmentPost> posts, DateTime now)
    {
        var today = DateOnly.FromDateTime(now);
        return posts.Where(p => p.Status == "open" && (p.ApplicationDeadline <= now ||
            db.SemesterPolicies.Any(s => s.SemesterId == p.SemesterId && s.TeamSelfSelectEnd < today)));
    }

    public async Task UpdateApplicationStatusAsync(Guid applicationId, string newStatus, CancellationToken ct)
    {
        var updatedAt = DateTime.UtcNow;
        var affected = await db.PendingApplications.Where(c => c.CandidateId == applicationId)
            .ExecuteUpdateAsync(update => update
                .SetProperty(c => c.Status, newStatus)
                .SetProperty(c => c.UpdatedAt, updatedAt), ct);
        if (affected == 0)
            throw new ConflictException("Đơn ứng tuyển hoặc lời mời đã được xử lý.");
    }

    public async Task ReactivateApplicationAsync(Guid applicationId, string expectedStatus, string? message, CancellationToken ct)
    {
        var updatedAt = DateTime.UtcNow;
        var affected = await db.Candidates.Where(c => c.CandidateId == applicationId && c.Status == expectedStatus &&
                !db.SemesterPolicies.Any(s => s.SemesterId == c.Post.SemesterId && s.TeamSelfSelectEnd < DateOnly.FromDateTime(updatedAt)))
            .ExecuteUpdateAsync(update => update
                .SetProperty(c => c.Status, "pending")
                .SetProperty(c => c.Message, c => message ?? c.Message)
                .SetProperty(c => c.UpdatedAt, updatedAt), ct);
        if (affected == 0)
            throw new ConflictException("Trạng thái đơn hoặc lời mời đã thay đổi. Vui lòng tải lại và thử lại.");
    }

    public async Task<int> CloseAllOpenPostsForGroupAsync(Guid groupId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var today = DateOnly.FromDateTime(now);
        return await db.RecruitmentPosts.Where(p => p.GroupId == groupId && p.Status == "open")
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, p => p.ApplicationDeadline <= now ||
                db.SemesterPolicies.Any(sp => sp.SemesterId == p.SemesterId && sp.TeamSelfSelectEnd < today) ? "expired" : "closed")
                .SetProperty(p => p.UpdatedAt, now), ct);
    }

    public async Task<int> RejectPendingApplicationsForUserInGroupAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var q = from c in db.PendingApplications
                join p in db.RecruitmentPosts on c.PostId equals p.PostId
                where p.GroupId == groupId && c.ApplicantUserId == userId && c.Status == "pending"
                select c;
        var updatedAt = DateTime.UtcNow;
        return await q.ExecuteUpdateAsync(update => update
            .SetProperty(c => c.Status, "rejected")
            .SetProperty(c => c.UpdatedAt, updatedAt), ct);
    }

    public async Task<int> WithdrawPendingApplicationsForUserInSemesterAsync(Guid userId, Guid semesterId, CancellationToken ct)
    {
        var q = from c in db.PendingApplications
                join p in db.RecruitmentPosts on c.PostId equals p.PostId
                where p.SemesterId == semesterId
                      && c.ApplicantUserId == userId
                      && c.Status == "pending"
                select c;

        var updatedAt = DateTime.UtcNow;
        return await q.ExecuteUpdateAsync(update => update
            .SetProperty(c => c.Status, "withdrawn")
            .SetProperty(c => c.UpdatedAt, updatedAt), ct);
    }

    public async Task<int> RejectPendingProfileInvitationsAsync(Guid ownerUserId, Guid semesterId, Guid keepCandidateId, CancellationToken ct)
    {
        var q = from c in db.PendingApplications
                join p in db.RecruitmentPosts on c.PostId equals p.PostId
                where p.UserId == ownerUserId
                      && p.PostType == "individual"
                      && p.SemesterId == semesterId
                      && c.Status == "pending"
                      && c.CandidateId != keepCandidateId
                select c;
        var updatedAt = DateTime.UtcNow;
        return await q.ExecuteUpdateAsync(update => update
            .SetProperty(c => c.Status, "rejected")
            .SetProperty(c => c.UpdatedAt, updatedAt), ct);
    }

    public async Task<int> DeleteProfilePostsForUserAsync(Guid userId, Guid semesterId, CancellationToken ct)
    {
        var posts = await db.RecruitmentPosts
            .Where(p => p.PostType == "individual"
                        && p.UserId == userId
                        && p.SemesterId == semesterId)
            .ToListAsync(ct);

        if (posts.Count == 0) return 0;
        db.RecruitmentPosts.RemoveRange(posts);
        return await db.SaveChangesAsync(ct);
    }
}
