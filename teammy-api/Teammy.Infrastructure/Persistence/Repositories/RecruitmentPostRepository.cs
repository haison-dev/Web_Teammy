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

    public async Task DeletePostAsync(Guid postId, CancellationToken ct)
    {
        var post = await db.RecruitmentPosts.FirstOrDefaultAsync(x => x.PostId == postId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài đăng.");
        db.RecruitmentPosts.Remove(post);
        await db.SaveChangesAsync(ct);
    }

    public async Task ExpireOpenPostsAsync(DateTime utcNow, CancellationToken ct)
    {
        var toExpire = await db.RecruitmentPosts
            .Where(p => p.Status == "open" && p.ApplicationDeadline.HasValue && p.ApplicationDeadline <= utcNow)
            .ToListAsync(ct);
        if (toExpire.Count == 0) return;

        foreach (var post in toExpire)
        {
            post.Status = "expired";
            post.UpdatedAt = utcNow;
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task UpdateApplicationStatusAsync(Guid applicationId, string newStatus, CancellationToken ct)
    {
        var c = await db.Candidates.FirstOrDefaultAsync(x => x.CandidateId == applicationId, ct)
            ?? throw new NotFoundException("Không tìm thấy đơn ứng tuyển.");
        c.Status = newStatus;
        c.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public async Task ReactivateApplicationAsync(Guid applicationId, string? message, CancellationToken ct)
    {
        var c = await db.Candidates.FirstOrDefaultAsync(x => x.CandidateId == applicationId, ct)
            ?? throw new NotFoundException("Không tìm thấy đơn ứng tuyển.");
        c.Status = "pending";
        if (message is not null) c.Message = message;
        c.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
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
        var items = await q.ToListAsync(ct);
        if (items.Count == 0) return 0;
        foreach (var c in items) { c.Status = "rejected"; c.UpdatedAt = DateTime.UtcNow; }
        return await db.SaveChangesAsync(ct);
    }

    public async Task<int> WithdrawPendingApplicationsForUserInSemesterAsync(Guid userId, Guid semesterId, CancellationToken ct)
    {
        var q = from c in db.Candidates
                join p in db.RecruitmentPosts on c.PostId equals p.PostId
                where p.SemesterId == semesterId
                      && c.ApplicantUserId == userId
                      && c.Status == "pending"
                select c;

        var items = await q.ToListAsync(ct);
        if (items.Count == 0) return 0;

        foreach (var c in items)
        {
            c.Status = "withdrawn";
            c.UpdatedAt = DateTime.UtcNow;
        }

        return await db.SaveChangesAsync(ct);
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
        var items = await q.ToListAsync(ct);
        if (items.Count == 0) return 0;
        foreach (var c in items)
        {
            c.Status = "rejected";
            c.UpdatedAt = DateTime.UtcNow;
        }

        return await db.SaveChangesAsync(ct);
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
