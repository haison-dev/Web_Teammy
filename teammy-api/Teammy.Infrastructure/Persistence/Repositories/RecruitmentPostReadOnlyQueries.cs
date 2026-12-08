using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Posts.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class RecruitmentPostReadOnlyQueries(AppDbContext db) : IRecruitmentPostReadOnlyQueries
{
    public Task<bool> HasOtherOpenGroupPostAsync(Guid groupId, Guid postId, CancellationToken ct)
        => db.PostsWithEffectiveStatus.AnyAsync(p => p.GroupId == groupId && p.PostType == "group_hiring"
            && p.Status == "open" && p.PostId != postId, ct);

    public Task<Guid?> GetActiveSemesterIdAsync(CancellationToken ct)
        => db.Semesters.Where(s => s.IsActive).Select(s => (Guid?)s.SemesterId).FirstOrDefaultAsync(ct);

    public Task<RecruitmentPostDetailDto?> GetAsync(Guid id, Teammy.Application.Posts.Dtos.ExpandOptions expand, Guid? currentUserId, CancellationToken ct)
        => db.PostsWithEffectiveStatus
            .Where(p => p.PostId == id)
            .Join(db.Semesters.AsNoTracking(), p => p.SemesterId, s => s.SemesterId, (p, s) => new { p, s })
            .GroupJoin(db.Groups.AsNoTracking(), ps => ps.p.GroupId, g => g.GroupId, (ps, grps) => new { ps, grps })
            .SelectMany(x => x.grps.DefaultIfEmpty(), (x, g) => new { x.ps.p, x.ps.s, g })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.p.MajorId, m => m.MajorId, (t, ms) => new { t.p, t.s, t.g, ms })
            .SelectMany(x => x.ms.DefaultIfEmpty(), (x, m) => new { x.p, x.s, x.g, m })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.g != null ? (Guid?)t.g.MajorId : null, gm => (Guid?)gm.MajorId, (t, gms) => new { t.p, t.s, t.g, t.m, gms })
            .SelectMany(x => x.gms.DefaultIfEmpty(), (x, gm) => new { x.p, x.s, x.g, x.m, gm })
            .GroupJoin(db.Topics.AsNoTracking(), t => t.g != null ? (Guid?)t.g.TopicId : null, tp => (Guid?)tp.TopicId, (t, tps) => new { t.p, t.s, t.g, t.m, t.gm, tps })
            .SelectMany(x => x.tps.DefaultIfEmpty(), (x, topic) => new { x.p, x.s, x.g, x.m, x.gm, topic })
            .GroupJoin(db.Users.AsNoTracking(), t => t.g != null ? t.g.Mentors.Where(m => m.IsPrimary).Select(m => (Guid?)m.UserId).FirstOrDefault() : null, u => (Guid?)u.UserId, (t, mentors) => new { t.p, t.s, t.g, t.m, t.gm, t.topic, mentors })
            .SelectMany(x => x.mentors.DefaultIfEmpty(), (x, mentor) => new { x.p, x.s, x.g, x.m, x.gm, x.topic, mentor })
            .Select(x => new RecruitmentPostDetailDto(
                x.p.PostId,
                x.p.SemesterId,
                string.Concat(x.s.Season ?? "", " ", (x.s.Year.HasValue ? x.s.Year.Value.ToString() : "")),
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Semester) != 0
                    ? new PostSemesterDto(x.s.SemesterId, x.s.Season, x.s.Year, x.s.StartDate, x.s.EndDate, x.s.IsActive)
                    : null,
                x.p.Title,
                x.p.Status,
                x.p.PostType,
                x.p.GroupId,
                x.g != null ? x.g.Name : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Group) != 0 && x.g != null
                    ? new PostGroupDto(
                        x.g.GroupId,
                        x.g.SemesterId,
                        x.g.Mentors.Where(gm => gm.IsPrimary).Select(gm => (Guid?)gm.UserId).FirstOrDefault(),
                        x.g.Name,
                        x.g.Description,
                        x.g.Status,
                        x.g.MaxMembers,
                        x.g.MajorId,
                        x.g.TopicId,
                        x.g.CreatedAt,
                        x.g.UpdatedAt,
                        x.gm != null ? new PostMajorDto(x.gm.MajorId, x.gm.MajorName) : null,
                        x.topic != null ? new PostTopicDto(
                            x.topic.TopicId,
                            x.topic.SemesterId,
                            x.topic.MajorId,
                            x.topic.Title,
                            x.topic.Description,
                            x.topic.Status,
                            x.topic.CreatedBy,
                            x.topic.CreatedAt) : null,
                        x.mentor != null ? new PostUserDto(
                            x.mentor.UserId,
                            x.mentor.Email!,
                            x.mentor.DisplayName!,
                            x.mentor.AvatarUrl,
                            x.mentor.EmailVerified) : null)
                    : null,
                x.p.MajorId,
                x.m != null ? x.m.MajorName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Major) != 0 && x.m != null
                    ? new PostMajorDto(x.m.MajorId, x.m.MajorName)
                    : null,
                x.p.Description,
                x.p.PositionNeeded,
                ParseSkills(x.p.RequiredSkills),
                x.p.CreatedAt,
                x.p.GroupId != null
                    ? db.GroupMembers.Count(mb => mb.GroupId == x.p.GroupId && (mb.Status == "member" || mb.Status == "leader"))
                    : 0,
                x.p.ApplicationDeadline,
                currentUserId.HasValue && db.CandidatesWithEffectiveStatus.Any(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value),
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value)
                        .Select(c => (Guid?)c.CandidateId)
                        .FirstOrDefault()
                    : null,
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value)
                        .Select(c => c.Status)
                        .FirstOrDefault()
                    : null,
                db.CandidatesWithEffectiveStatus.Count(c => c.PostId == x.p.PostId)
            ))
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<RecruitmentPostSummaryDto>> ListAsync(string? skills, Guid? majorId, string? status, Teammy.Application.Posts.Dtos.ExpandOptions expand, Guid? currentUserId, CancellationToken ct)
    {
        var q = db.PostsWithEffectiveStatus.Where(p => p.Status != "removed"
            || (currentUserId.HasValue && db.GroupMembers.Any(m => m.GroupId == p.GroupId && m.UserId == currentUserId && m.Status == "leader")));
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(p => p.Status == status);
        if (majorId.HasValue) q = q.Where(p => p.MajorId == majorId);
        // Lọc kỹ năng đặt ở service để tránh lỗi phân biệt hoa thường khi lưu JSON

        return await q
            .OrderByDescending(p => p.CreatedAt)
            .Join(db.Semesters.AsNoTracking(), p => p.SemesterId, s => s.SemesterId, (p, s) => new { p, s })
            .GroupJoin(db.Groups.AsNoTracking(), ps => ps.p.GroupId, g => g.GroupId, (ps, grps) => new { ps, grps })
            .SelectMany(x => x.grps.DefaultIfEmpty(), (x, g) => new { x.ps.p, x.ps.s, g })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.p.MajorId, m => m.MajorId, (t, ms) => new { t.p, t.s, t.g, ms })
            .SelectMany(x => x.ms.DefaultIfEmpty(), (x, m) => new { x.p, x.s, x.g, m })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.g != null ? (Guid?)t.g.MajorId : null, gm => (Guid?)gm.MajorId, (t, gms) => new { t.p, t.s, t.g, t.m, gms })
            .SelectMany(x => x.gms.DefaultIfEmpty(), (x, gm) => new { x.p, x.s, x.g, x.m, gm })
            .GroupJoin(db.Topics.AsNoTracking(), t => t.g != null ? (Guid?)t.g.TopicId : null, tp => (Guid?)tp.TopicId, (t, tps) => new { t.p, t.s, t.g, t.m, t.gm, tps })
            .SelectMany(x => x.tps.DefaultIfEmpty(), (x, topic) => new { x.p, x.s, x.g, x.m, x.gm, topic })
            .GroupJoin(db.Users.AsNoTracking(), t => t.g != null ? t.g.Mentors.Where(m => m.IsPrimary).Select(m => (Guid?)m.UserId).FirstOrDefault() : null, u => (Guid?)u.UserId, (t, mentors) => new { t.p, t.s, t.g, t.m, t.gm, t.topic, mentors })
            .SelectMany(x => x.mentors.DefaultIfEmpty(), (x, mentor) => new { x.p, x.s, x.g, x.m, x.gm, x.topic, mentor })
            .Select(x => new RecruitmentPostSummaryDto(
                x.p.PostId,
                x.p.SemesterId,
                string.Concat(x.s.Season ?? "", " ", (x.s.Year.HasValue ? x.s.Year.Value.ToString() : "")),
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Semester) != 0
                    ? new PostSemesterDto(x.s.SemesterId, x.s.Season, x.s.Year, x.s.StartDate, x.s.EndDate, x.s.IsActive)
                    : null,
                x.p.Title,
                x.p.Status,
                x.p.PostType,
                x.p.GroupId,
                x.g != null ? x.g.Name : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Group) != 0 && x.g != null
                    ? new PostGroupDto(
                        x.g.GroupId,
                        x.g.SemesterId,
                        x.g.Mentors.Where(gm => gm.IsPrimary).Select(gm => (Guid?)gm.UserId).FirstOrDefault(),
                        x.g.Name,
                        x.g.Description,
                        x.g.Status,
                        x.g.MaxMembers,
                        x.g.MajorId,
                        x.g.TopicId,
                        x.g.CreatedAt,
                        x.g.UpdatedAt,
                        x.gm != null ? new PostMajorDto(x.gm.MajorId, x.gm.MajorName) : null,
                        x.topic != null ? new PostTopicDto(
                            x.topic.TopicId,
                            x.topic.SemesterId,
                            x.topic.MajorId,
                            x.topic.Title,
                            x.topic.Description,
                            x.topic.Status,
                            x.topic.CreatedBy,
                            x.topic.CreatedAt) : null,
                        x.mentor != null ? new PostUserDto(
                            x.mentor.UserId,
                            x.mentor.Email!,
                            x.mentor.DisplayName!,
                            x.mentor.AvatarUrl,
                            x.mentor.EmailVerified) : null)
                    : null,
                x.p.MajorId,
                x.m != null ? x.m.MajorName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Major) != 0 && x.m != null
                    ? new PostMajorDto(x.m.MajorId, x.m.MajorName)
                    : null,
                x.p.PositionNeeded,
                ParseSkills(x.p.RequiredSkills),
                x.p.GroupId != null
                    ? db.GroupMembers.Count(mb => mb.GroupId == x.p.GroupId && (mb.Status == "member" || mb.Status == "leader"))
                    : 0,
                x.p.Description,
                x.p.CreatedAt,
                x.p.ApplicationDeadline,
                currentUserId.HasValue && db.CandidatesWithEffectiveStatus.Any(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value),
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value)
                        .Select(c => (Guid?)c.CandidateId)
                        .FirstOrDefault()
                    : null,
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value)
                        .Select(c => c.Status)
                        .FirstOrDefault()
                    : null,
                db.CandidatesWithEffectiveStatus.Count(c => c.PostId == x.p.PostId)
            ))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<RecruitmentPostSummaryDto>> ListByGroupAsync(Guid groupId, Teammy.Application.Posts.Dtos.ExpandOptions expand, Guid? currentUserId, CancellationToken ct)
    {
        var q = db.PostsWithEffectiveStatus
            .Where(p => p.GroupId == groupId);

        return await q
            .OrderByDescending(p => p.CreatedAt)
            .Join(db.Semesters.AsNoTracking(), p => p.SemesterId, s => s.SemesterId, (p, s) => new { p, s })
            .GroupJoin(db.Groups.AsNoTracking(), ps => ps.p.GroupId, g => g.GroupId, (ps, grps) => new { ps, grps })
            .SelectMany(x => x.grps.DefaultIfEmpty(), (x, g) => new { x.ps.p, x.ps.s, g })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.p.MajorId, m => m.MajorId, (t, ms) => new { t.p, t.s, t.g, ms })
            .SelectMany(x => x.ms.DefaultIfEmpty(), (x, m) => new { x.p, x.s, x.g, m })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.g != null ? (Guid?)t.g.MajorId : null, gm => (Guid?)gm.MajorId, (t, gms) => new { t.p, t.s, t.g, t.m, gms })
            .SelectMany(x => x.gms.DefaultIfEmpty(), (x, gm) => new { x.p, x.s, x.g, x.m, gm })
            .GroupJoin(db.Topics.AsNoTracking(), t => t.g != null ? (Guid?)t.g.TopicId : null, tp => (Guid?)tp.TopicId, (t, tps) => new { t.p, t.s, t.g, t.m, t.gm, tps })
            .SelectMany(x => x.tps.DefaultIfEmpty(), (x, topic) => new { x.p, x.s, x.g, x.m, x.gm, topic })
            .GroupJoin(db.Users.AsNoTracking(), t => t.g != null ? t.g.Mentors.Where(m => m.IsPrimary).Select(m => (Guid?)m.UserId).FirstOrDefault() : null, u => (Guid?)u.UserId, (t, mentors) => new { t.p, t.s, t.g, t.m, t.gm, t.topic, mentors })
            .SelectMany(x => x.mentors.DefaultIfEmpty(), (x, mentor) => new { x.p, x.s, x.g, x.m, x.gm, x.topic, mentor })
            .Select(x => new RecruitmentPostSummaryDto(
                x.p.PostId,
                x.p.SemesterId,
                string.Concat(x.s.Season ?? "", " ", (x.s.Year.HasValue ? x.s.Year.Value.ToString() : "")),
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Semester) != 0
                    ? new PostSemesterDto(x.s.SemesterId, x.s.Season, x.s.Year, x.s.StartDate, x.s.EndDate, x.s.IsActive)
                    : null,
                x.p.Title,
                x.p.Status,
                x.p.PostType,
                x.p.GroupId,
                x.g != null ? x.g.Name : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Group) != 0 && x.g != null
                    ? new PostGroupDto(
                        x.g.GroupId,
                        x.g.SemesterId,
                        x.g.Mentors.Where(gm => gm.IsPrimary).Select(gm => (Guid?)gm.UserId).FirstOrDefault(),
                        x.g.Name,
                        x.g.Description,
                        x.g.Status,
                        x.g.MaxMembers,
                        x.g.MajorId,
                        x.g.TopicId,
                        x.g.CreatedAt,
                        x.g.UpdatedAt,
                        x.gm != null ? new PostMajorDto(x.gm.MajorId, x.gm.MajorName) : null,
                        x.topic != null ? new PostTopicDto(
                            x.topic.TopicId,
                            x.topic.SemesterId,
                            x.topic.MajorId,
                            x.topic.Title,
                            x.topic.Description,
                            x.topic.Status,
                            x.topic.CreatedBy,
                            x.topic.CreatedAt) : null,
                        x.mentor != null ? new PostUserDto(
                            x.mentor.UserId,
                            x.mentor.Email!,
                            x.mentor.DisplayName!,
                            x.mentor.AvatarUrl,
                            x.mentor.EmailVerified) : null)
                    : null,
                x.p.MajorId,
                x.m != null ? x.m.MajorName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Major) != 0 && x.m != null
                    ? new PostMajorDto(x.m.MajorId, x.m.MajorName)
                    : null,
                x.p.PositionNeeded,
                ParseSkills(x.p.RequiredSkills),
                x.g != null
                    ? db.GroupMembers.Count(mb => mb.GroupId == x.g.GroupId && (mb.Status == "member" || mb.Status == "leader"))
                    : 0,
                x.p.Description,
                x.p.CreatedAt,
                x.p.ApplicationDeadline,
                currentUserId.HasValue && db.CandidatesWithEffectiveStatus.Any(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value),
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value)
                        .Select(c => (Guid?)c.CandidateId)
                        .FirstOrDefault()
                    : null,
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == currentUserId.Value)
                        .Select(c => c.Status)
                        .FirstOrDefault()
                    : null,
                db.CandidatesWithEffectiveStatus.Count(c => c.PostId == x.p.PostId)
            ))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<ApplicationDto>> ListApplicationsAsync(Guid postId, CancellationToken ct)
    {
        var q = from c in db.CandidatesWithEffectiveStatus
                where c.PostId == postId
                join u in db.Users.AsNoTracking() on c.ApplicantUserId equals u.UserId into uu
                from u in uu.DefaultIfEmpty()
                orderby c.CreatedAt descending
                select new ApplicationDto(
                    c.CandidateId,
                    c.ApplicantUserId,
                    c.ApplicantGroupId,
                    c.Status,
                    c.Message,
                    c.CreatedAt,
                    u != null ? u.Email : null,
                    u != null ? u.DisplayName : null
                );
        return await q.ToListAsync(ct);
    }

    public Task<(Guid? GroupId, Guid SemesterId, Guid? OwnerUserId, DateTime? ApplicationDeadline, string Status)> GetPostOwnerAsync(Guid postId, CancellationToken ct)
        => db.PostsWithEffectiveStatus
            .Where(p => p.PostId == postId)
            .Select(p => new ValueTuple<Guid?, Guid, Guid?, DateTime?, string>(p.GroupId, p.SemesterId, p.UserId, p.ApplicationDeadline, p.Status))
            .FirstOrDefaultAsync(ct);

    public Task<(Guid ApplicationId, string Status)?> FindApplicationByPostAndUserAsync(Guid postId, Guid userId, CancellationToken ct)
        => db.CandidatesWithEffectiveStatus
            .Where(c => c.PostId == postId && c.ApplicantUserId == userId)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new ValueTuple<Guid, string>(c.CandidateId, c.Status))
            .FirstOrDefaultAsync(ct)
            .ContinueWith(t => t.Result == default ? (ValueTuple<Guid, string>?)null : t.Result, ct);
    public Task<(Guid ApplicationId, string Status)?> FindApplicationByPostAndGroupAsync(Guid postId, Guid groupId, CancellationToken ct)
        => db.CandidatesWithEffectiveStatus
            .Where(c => c.PostId == postId && c.ApplicantGroupId == groupId)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new ValueTuple<Guid, string>(c.CandidateId, c.Status))
            .FirstOrDefaultAsync(ct)
            .ContinueWith(t => t.Result == default ? (ValueTuple<Guid, string>?)null : t.Result, ct);

    public async Task<IReadOnlyList<ProfilePostInvitationDto>> ListProfileInvitationsAsync(Guid ownerUserId, string? status, CancellationToken ct)
    {
        var q =
            from c in db.CandidatesWithEffectiveStatus
            join p in db.PostsWithEffectiveStatus on c.PostId equals p.PostId
            join g in db.Groups.AsNoTracking() on c.ApplicantGroupId equals g.GroupId
            where p.UserId == ownerUserId && p.PostType == "individual" && c.ApplicantGroupId != null
            select new { c, p, g };

        if (!string.IsNullOrWhiteSpace(status))
        {
            q = q.Where(x => x.c.Status == status);
        }

        var query =
            from item in q
            join m in db.Majors.AsNoTracking() on item.g.MajorId equals m.MajorId into mj
            from m in mj.DefaultIfEmpty()
            join gm in db.GroupMembers.AsNoTracking().Where(mm => mm.Status == "leader") on item.g.GroupId equals gm.GroupId into gmj
            from gm in gmj.DefaultIfEmpty()
            join leader in db.Users.AsNoTracking() on gm.UserId equals leader.UserId into lj
            from leader in lj.DefaultIfEmpty()
            orderby item.c.CreatedAt descending
            select new ProfilePostInvitationDto(
                item.c.CandidateId,
                item.p.PostId,
                item.g.GroupId,
                item.g.Name,
                item.c.Status,
                item.c.CreatedAt,
                item.p.SemesterId,
                item.g.MajorId,
                m != null ? m.MajorName : null,
                leader != null ? (Guid?)leader.UserId : null,
                leader != null ? leader.DisplayName : null,
                leader != null ? leader.Email : null
            );

    return await query.ToListAsync(ct);
    }

    public Task<ProfilePostInvitationDetail?> GetProfileInvitationAsync(Guid candidateId, Guid ownerUserId, CancellationToken ct)
        => (from c in db.CandidatesWithEffectiveStatus
            join p in db.PostsWithEffectiveStatus on c.PostId equals p.PostId
            join g in db.Groups.AsNoTracking() on c.ApplicantGroupId equals g.GroupId
            where c.CandidateId == candidateId
                  && p.PostType == "individual"
                  && p.UserId == ownerUserId
                  && c.ApplicantGroupId != null
            select new ProfilePostInvitationDetail(
                c.CandidateId,
                p.PostId,
                g.GroupId,
                p.SemesterId,
                g.MajorId,
                c.Status))
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<RecruitmentPostSummaryDto>> ListAppliedByUserAsync(Guid userId, Teammy.Application.Posts.Dtos.ExpandOptions expand, CancellationToken ct)
    {
        var q = db.PostsWithEffectiveStatus
            .Where(p => db.CandidatesWithEffectiveStatus.Any(c => c.PostId == p.PostId && c.ApplicantUserId == userId));

        return await q
            .OrderByDescending(p => p.CreatedAt)
            .Join(db.Semesters.AsNoTracking(), p => p.SemesterId, s => s.SemesterId, (p, s) => new { p, s })
            .GroupJoin(db.Groups.AsNoTracking(), ps => ps.p.GroupId, g => g.GroupId, (ps, grps) => new { ps, grps })
            .SelectMany(x => x.grps.DefaultIfEmpty(), (x, g) => new { x.ps.p, x.ps.s, g })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.p.MajorId, m => m.MajorId, (t, ms) => new { t.p, t.s, t.g, ms })
            .SelectMany(x => x.ms.DefaultIfEmpty(), (x, m) => new { x.p, x.s, x.g, m })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.g != null ? (Guid?)t.g.MajorId : null, gm => (Guid?)gm.MajorId, (t, gms) => new { t.p, t.s, t.g, t.m, gms })
            .SelectMany(x => x.gms.DefaultIfEmpty(), (x, gm) => new { x.p, x.s, x.g, x.m, gm })
            .GroupJoin(db.Topics.AsNoTracking(), t => t.g != null ? (Guid?)t.g.TopicId : null, tp => (Guid?)tp.TopicId, (t, tps) => new { t.p, t.s, t.g, t.m, t.gm, tps })
            .SelectMany(x => x.tps.DefaultIfEmpty(), (x, topic) => new { x.p, x.s, x.g, x.m, x.gm, topic })
            .GroupJoin(db.Users.AsNoTracking(), t => t.g != null ? t.g.Mentors.Where(m => m.IsPrimary).Select(m => (Guid?)m.UserId).FirstOrDefault() : null, u => (Guid?)u.UserId, (t, mentors) => new { t.p, t.s, t.g, t.m, t.gm, t.topic, mentors })
            .SelectMany(x => x.mentors.DefaultIfEmpty(), (x, mentor) => new { x.p, x.s, x.g, x.m, x.gm, x.topic, mentor })
            .Select(x => new RecruitmentPostSummaryDto(
                x.p.PostId,
                x.p.SemesterId,
                string.Concat(x.s.Season ?? "", " ", (x.s.Year.HasValue ? x.s.Year.Value.ToString() : "")),
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Semester) != 0
                    ? new PostSemesterDto(x.s.SemesterId, x.s.Season, x.s.Year, x.s.StartDate, x.s.EndDate, x.s.IsActive)
                    : null,
                x.p.Title,
                x.p.Status,
                x.p.PostType,
                x.p.GroupId,
                x.g != null ? x.g.Name : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Group) != 0 && x.g != null
                    ? new PostGroupDto(
                        x.g.GroupId,
                        x.g.SemesterId,
                        x.g.Mentors.Where(gm => gm.IsPrimary).Select(gm => (Guid?)gm.UserId).FirstOrDefault(),
                        x.g.Name,
                        x.g.Description,
                        x.g.Status,
                        x.g.MaxMembers,
                        x.g.MajorId,
                        x.g.TopicId,
                        x.g.CreatedAt,
                        x.g.UpdatedAt,
                        x.gm != null ? new PostMajorDto(x.gm.MajorId, x.gm.MajorName) : null,
                        x.topic != null ? new PostTopicDto(
                            x.topic.TopicId,
                            x.topic.SemesterId,
                            x.topic.MajorId,
                            x.topic.Title,
                            x.topic.Description,
                            x.topic.Status,
                            x.topic.CreatedBy,
                            x.topic.CreatedAt) : null,
                        x.mentor != null ? new PostUserDto(
                            x.mentor.UserId,
                            x.mentor.Email!,
                            x.mentor.DisplayName!,
                            x.mentor.AvatarUrl,
                            x.mentor.EmailVerified) : null)
                    : null,
                x.p.MajorId,
                x.m != null ? x.m.MajorName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Major) != 0 && x.m != null
                    ? new PostMajorDto(x.m.MajorId, x.m.MajorName)
                    : null,
                x.p.PositionNeeded,
                ParseSkills(x.p.RequiredSkills),
                x.p.GroupId != null
                    ? db.GroupMembers.Count(mb => mb.GroupId == x.p.GroupId && (mb.Status == "member" || mb.Status == "leader"))
                    : 0,
                x.p.Description,
                x.p.CreatedAt,
                x.p.ApplicationDeadline,
                true, // hasApplied luôn đúng với danh sách này
                db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == userId)
                    .Select(c => (Guid?)c.CandidateId).FirstOrDefault(),
                db.CandidatesWithEffectiveStatus.Where(c => c.PostId == x.p.PostId && c.ApplicantUserId == userId)
                    .Select(c => c.Status).FirstOrDefault(),
                db.CandidatesWithEffectiveStatus.Count(c => c.PostId == x.p.PostId)
            ))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<ProfilePostSummaryDto>> ListProfilePostsAsync(string? skills, Guid? majorId, string? status, Teammy.Application.Posts.Dtos.ExpandOptions expand, Guid? currentUserId, CancellationToken ct)
    {
        var q = db.PostsWithEffectiveStatus
            .Where(p => p.PostType == "individual"
                        && (p.Status != "removed" || (currentUserId.HasValue && p.UserId == currentUserId))
                        && !db.GroupMembers.Any(m =>
                            m.UserId == p.UserId
                            && m.SemesterId == p.SemesterId
                            && (m.Status == "member" || m.Status == "leader")));
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(p => p.Status == status);
        if (majorId.HasValue) q = q.Where(p => p.MajorId == majorId);
        // Lọc kỹ năng được xử lý ở service

        return await q
            .OrderByDescending(p => p.CreatedAt)
            .Join(db.Semesters.AsNoTracking(), p => p.SemesterId, s => s.SemesterId, (p, s) => new { p, s })
            .GroupJoin(db.Majors.AsNoTracking(), ps => ps.p.MajorId, m => m.MajorId, (ps, ms) => new { ps, ms })
            .SelectMany(x => x.ms.DefaultIfEmpty(), (x, m) => new { x.ps.p, x.ps.s, m })
            .GroupJoin(db.Users.AsNoTracking(), t => t.p.UserId, u => u.UserId, (t, us) => new { t.p, t.s, t.m, us })
            .SelectMany(x => x.us.DefaultIfEmpty(), (x, u) => new { x.p, x.s, x.m, u })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.u != null ? (Guid?)t.u.MajorId : null, um => (Guid?)um.MajorId, (t, ums) => new { t.p, t.s, t.m, t.u, ums })
            .SelectMany(x => x.ums.DefaultIfEmpty(), (x, um) => new { x.p, x.s, x.m, x.u, um })
            .Select(x => new ProfilePostSummaryDto(
                x.p.PostId,
                x.p.SemesterId,
                string.Concat(x.s.Season ?? "", " ", (x.s.Year.HasValue ? x.s.Year.Value.ToString() : "")),
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Semester) != 0
                    ? new PostSemesterDto(x.s.SemesterId, x.s.Season, x.s.Year, x.s.StartDate, x.s.EndDate, x.s.IsActive)
                    : null,
                x.p.Title,
                x.p.Status,
                x.p.PostType,
                x.p.UserId,
                x.u != null ? x.u.DisplayName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.User) != 0 && x.u != null
                    ? new ProfilePostUserDto(
                        x.u.UserId,
                        x.u.Email,
                        x.u.DisplayName,
                        x.u.AvatarUrl,
                        x.u.EmailVerified,
                        x.u.Phone,
                        x.u.StudentCode,
                        x.u.Gender,
                        x.u.MajorId,
                        x.um != null ? x.um.MajorName : null,
                        x.u.Skills,
                        x.u.SkillsCompleted,
                        x.u.IsActive,
                        x.u.CreatedAt,
                        x.u.UpdatedAt)
                    : null,
                x.p.MajorId,
                x.m != null ? x.m.MajorName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Major) != 0 && x.m != null
                    ? new PostMajorDto(x.m.MajorId, x.m.MajorName)
                    : null,
                x.p.Description,
                x.p.PositionNeeded,
                x.p.CreatedAt,
                currentUserId.HasValue &&
                    db.CandidatesWithEffectiveStatus.Any(c =>
                        c.PostId == x.p.PostId &&
                        (c.AppliedByUserId == currentUserId.Value ||
                         (x.p.UserId == currentUserId.Value && c.ApplicantGroupId != null))),
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus
                        .Where(c =>
                            c.PostId == x.p.PostId &&
                            (c.AppliedByUserId == currentUserId.Value ||
                             (x.p.UserId == currentUserId.Value && c.ApplicantGroupId != null)))
                        .OrderByDescending(c => c.CreatedAt)
                        .Select(c => (Guid?)c.CandidateId)
                        .FirstOrDefault()
                    : null,
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus
                        .Where(c =>
                            c.PostId == x.p.PostId &&
                            (c.AppliedByUserId == currentUserId.Value ||
                             (x.p.UserId == currentUserId.Value && c.ApplicantGroupId != null)))
                        .OrderByDescending(c => c.CreatedAt)
                        .Select(c => c.Status)
                        .FirstOrDefault()
                    : null
            ))
            .ToListAsync(ct);
    }

    public Task<ProfilePostDetailDto?> GetProfilePostAsync(Guid id, Teammy.Application.Posts.Dtos.ExpandOptions expand, Guid? currentUserId, CancellationToken ct)
        => db.PostsWithEffectiveStatus
            .Where(p => p.PostId == id
                        && p.PostType == "individual"
                        && !db.GroupMembers.Any(m =>
                            m.UserId == p.UserId
                            && m.SemesterId == p.SemesterId
                            && (m.Status == "member" || m.Status == "leader")))
            .Join(db.Semesters.AsNoTracking(), p => p.SemesterId, s => s.SemesterId, (p, s) => new { p, s })
            .GroupJoin(db.Majors.AsNoTracking(), ps => ps.p.MajorId, m => m.MajorId, (ps, ms) => new { ps, ms })
            .SelectMany(x => x.ms.DefaultIfEmpty(), (x, m) => new { x.ps.p, x.ps.s, m })
            .GroupJoin(db.Users.AsNoTracking(), t => t.p.UserId, u => u.UserId, (t, us) => new { t.p, t.s, t.m, us })
            .SelectMany(x => x.us.DefaultIfEmpty(), (x, u) => new { x.p, x.s, x.m, u })
            .GroupJoin(db.PositionLists.AsNoTracking(),
                t => t.u != null ? t.u.DesiredPositionId : null,
                pos => (Guid?)pos.PositionId,
                (t, poss) => new { t.p, t.s, t.m, t.u, poss })
            .SelectMany(x => x.poss.DefaultIfEmpty(), (x, pos) => new { x.p, x.s, x.m, x.u, pos })
            .GroupJoin(db.VwStudentsPools.AsNoTracking(),
                t => new { user_id = t.u != null ? (Guid?)t.u.UserId : null, semester_id = (Guid?)t.p.SemesterId },
                sp => new { user_id = sp.UserId, semester_id = sp.SemesterId },
                (t, sps) => new { t.p, t.s, t.m, t.u, t.pos, sps })
            .SelectMany(x => x.sps.DefaultIfEmpty(), (x, sp) => new { x.p, x.s, x.m, x.u, x.pos, SpDesiredPositionName = sp != null ? sp.DesiredPositionName : null })
            .GroupJoin(db.Majors.AsNoTracking(), t => t.u != null ? (Guid?)t.u.MajorId : null, um => (Guid?)um.MajorId, (t, ums) => new { t.p, t.s, t.m, t.u, t.pos, t.SpDesiredPositionName, ums })
            .SelectMany(x => x.ums.DefaultIfEmpty(), (x, um) => new { x.p, x.s, x.m, x.u, x.pos, x.SpDesiredPositionName, um })
            .Select(x => new ProfilePostDetailDto(
                x.p.PostId,
                x.p.SemesterId,
                string.Concat(x.s.Season ?? "", " ", (x.s.Year.HasValue ? x.s.Year.Value.ToString() : "")),
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Semester) != 0
                    ? new PostSemesterDto(x.s.SemesterId, x.s.Season, x.s.Year, x.s.StartDate, x.s.EndDate, x.s.IsActive)
                    : null,
                x.p.Title,
                x.p.Status,
                x.p.PostType,
                x.p.UserId,
                x.u != null ? x.u.DisplayName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.User) != 0 && x.u != null
                    ? new ProfilePostUserDto(
                        x.u.UserId,
                        x.u.Email,
                        x.u.DisplayName,
                        x.u.AvatarUrl,
                        x.u.EmailVerified,
                        x.u.Phone,
                        x.u.StudentCode,
                        x.u.Gender,
                        x.u.MajorId,
                        x.um != null ? x.um.MajorName : null,
                        x.u.Skills,
                        x.u.SkillsCompleted,
                        x.u.IsActive,
                        x.u.CreatedAt,
                        x.u.UpdatedAt)
                    : null,
                x.p.MajorId,
                x.m != null ? x.m.MajorName : null,
                (expand & Teammy.Application.Posts.Dtos.ExpandOptions.Major) != 0 && x.m != null
                    ? new PostMajorDto(x.m.MajorId, x.m.MajorName)
                    : null,
                x.p.Description,
                x.p.CreatedAt,
                x.p.PositionNeeded,
                currentUserId.HasValue &&
                    db.CandidatesWithEffectiveStatus.Any(c =>
                        c.PostId == x.p.PostId &&
                        (c.AppliedByUserId == currentUserId.Value ||
                         (x.p.UserId == currentUserId.Value && c.ApplicantGroupId != null))),
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus
                        .Where(c =>
                            c.PostId == x.p.PostId &&
                            (c.AppliedByUserId == currentUserId.Value ||
                             (x.p.UserId == currentUserId.Value && c.ApplicantGroupId != null)))
                        .OrderByDescending(c => c.CreatedAt)
                        .Select(c => (Guid?)c.CandidateId)
                        .FirstOrDefault()
                    : null,
                currentUserId.HasValue
                    ? db.CandidatesWithEffectiveStatus
                        .Where(c =>
                            c.PostId == x.p.PostId &&
                            (c.AppliedByUserId == currentUserId.Value ||
                             (x.p.UserId == currentUserId.Value && c.ApplicantGroupId != null)))
                        .OrderByDescending(c => c.CreatedAt)
                        .Select(c => c.Status)
                        .FirstOrDefault()
                    : null,
                x.pos != null ? x.pos.PositionName : x.SpDesiredPositionName
            ))
            .FirstOrDefaultAsync(ct);
    private static IReadOnlyList<string>? ParseSkills(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            var list = JsonSerializer.Deserialize<List<string>>(json);
            if (list is null || list.Count == 0) return null;
            return list;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
