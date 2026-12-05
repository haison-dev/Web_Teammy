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
        var post = await db.RecruitmentPosts.FirstOrDefaultAsync(x => x.PostId == postId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài đăng.");
        if (title is not null) post.Title = title;
        if (description is not null) post.Description = description;
        if (positionNeeded is not null) post.PositionNeeded = positionNeeded;
        if (requiredSkillsJson is not null) post.RequiredSkills = requiredSkillsJson;
        if (!string.IsNullOrWhiteSpace(status)) post.Status = status!;
        if (applicationDeadline.HasValue) post.ApplicationDeadline = applicationDeadline;
        post.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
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

        var toExpire = await db.RecruitmentPosts
            .Where(p => p.Status == "open"
                && ((p.ApplicationDeadline.HasValue && p.ApplicationDeadline <= utcNow) || closedSemesterIds.Contains(p.SemesterId)))
            .ToListAsync(ct);
        if (toExpire.Count > 0)
        {
            foreach (var post in toExpire)
            {
                post.Status = "expired";
                post.UpdatedAt = utcNow;
            }

            await db.SaveChangesAsync(ct);
        }

        await db.Candidates
            .Where(c => c.Status == "pending" && closedSemesterIds.Contains(c.Post.SemesterId))
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.Status, "expired").SetProperty(c => c.UpdatedAt, utcNow), ct);
    }

    public async Task UpdateApplicationStatusAsync(Guid applicationId, string newStatus, CancellationToken ct)
    {
        var updatedAt = DateTime.UtcNow;
        var affected = await db.Candidates.Where(c => c.CandidateId == applicationId && c.Status == "pending")
            .ExecuteUpdateAsync(update => update
                .SetProperty(c => c.Status, newStatus)
                .SetProperty(c => c.UpdatedAt, updatedAt), ct);
        if (affected == 0)
            throw new ConflictException("Đơn ứng tuyển hoặc lời mời đã được xử lý.");
    }

    public async Task ReactivateApplicationAsync(Guid applicationId, string expectedStatus, string? message, CancellationToken ct)
    {
        var updatedAt = DateTime.UtcNow;
        var affected = await db.Candidates.Where(c => c.CandidateId == applicationId && c.Status == expectedStatus)
            .ExecuteUpdateAsync(update => update
                .SetProperty(c => c.Status, "pending")
                .SetProperty(c => c.Message, c => message ?? c.Message)
                .SetProperty(c => c.UpdatedAt, updatedAt), ct);
        if (affected == 0)
            throw new ConflictException("Trạng thái đơn hoặc lời mời đã thay đổi. Vui lòng tải lại và thử lại.");
    }

    public async Task<int> CloseAllOpenPostsForGroupAsync(Guid groupId, CancellationToken ct)
    {
        var posts = await db.RecruitmentPosts.Where(p => p.GroupId == groupId && p.Status == "open").ToListAsync(ct);
        if (posts.Count == 0) return 0;
        foreach (var p in posts) { p.Status = "closed"; p.UpdatedAt = DateTime.UtcNow; }
        return await db.SaveChangesAsync(ct);
    }

    public async Task<int> RejectPendingApplicationsForUserInGroupAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var q = from c in db.Candidates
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
        var q = from c in db.Candidates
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
        var q = from c in db.Candidates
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
