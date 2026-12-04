using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Authorization.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Invitations.Dtos;
using Teammy.Domain.Authorization;

namespace Teammy.Application.Moderation;

public sealed class ForumModerationService(
    IForumModerationRepository reports,
    IContentModerationService content,
    IModerationNotifier notifier,
    IUnitOfWork unitOfWork,
    IGroupRepository groups,
    IUserReadOnlyQueries users,
    IUserRepository accounts,
    IAccountSessionNotifier sessions,
    IPermissionService permissions,
    IActivityLogService activity,
    IInvitationRepository invitations,
    IInvitationNotifier invitationNotifier,
    IRecruitmentPostRepository posts,
    ISpreadsheetService spreadsheets,
    IForumNotifier forumNotifier,
    Microsoft.Extensions.Logging.ILogger<ForumModerationService> logger)
{
    public Task<IReadOnlyList<ModerationReportDto>> ListReportsAsync(string? status, string? source,
        Guid? targetUserId, bool repeatOnly, int page, CancellationToken ct)
        => reports.ListReportsAsync(status, source, targetUserId, repeatOnly, Math.Clamp(page, 1, 10000), ct);

    public Task<IReadOnlyList<BannedTermDto>> ListTermsAsync(CancellationToken ct)
        => reports.ListTermsAsync(activeOnly: false, ct);

    public async Task<Guid> SaveTermAsync(Guid? id, SaveBannedTermRequest request, Guid actorId, CancellationToken ct)
    {
        var saved = await reports.SaveTermAsync(id, ValidateTerm(request), actorId, ct);
        content.Invalidate();
        return saved;
    }

    public async Task<int> ImportTermsAsync(Stream file, Guid actorId, CancellationToken ct)
    {
        var rows = spreadsheets.ReadRows(file, ["Term", "Language", "Severity"]);
        if (rows.Count is 0 or > 1000)
            throw new BadRequestException("Tệp phải chứa từ 1 đến 1000 dòng từ ngữ.");

        var entries = rows.Select(row => ValidateTerm(new SaveBannedTermRequest(
            row["Term"], row["Language"].Trim().ToLowerInvariant(), row["Severity"].Trim().ToLowerInvariant()))).ToList();
        await unitOfWork.ExecuteAsync(async () =>
        {
            var known = (await reports.ListTermsAsync(activeOnly: false, ct))
                .ToDictionary(t => (t.Term.ToLowerInvariant(), t.Language), t => t.Id);
            foreach (var term in entries)
            {
                var key = (term.Term!.ToLowerInvariant(), term.Language!);
                var id = await reports.SaveTermAsync(known.TryGetValue(key, out var existing) ? existing : null, term, actorId, ct);
                known[key] = id;
            }
        }, ct);
        content.Invalidate();
        return entries.Count;
    }

    private static SaveBannedTermRequest ValidateTerm(SaveBannedTermRequest request)
    {
        var term = RequireText(request.Term, 120, "từ ngữ kiểm duyệt");
        if (!term.Any(char.IsLetterOrDigit) || request.Language is not ("vi" or "en")
            || request.Severity is not ("block" or "flag"))
            throw new BadRequestException("Từ ngữ, ngôn ngữ hoặc mức độ không hợp lệ.");
        return request with { Term = term };
    }

    public async Task<ModerationCheck> CheckPostAsync(Guid userId, Guid semesterId, Guid? postId,
        CancellationToken ct, params string?[] fields)
    {
        var result = await content.CheckAsync(string.Join('\n', fields.Where(field => !string.IsNullOrWhiteSpace(field))), ct);
        if (!result.Blocked)
            return result;

        await CreateAutomaticReportAsync(result, userId, semesterId, postId, "Chặn nội dung khi đăng hoặc chỉnh sửa bài.", ct);
        throw new BadRequestException("Nội dung có từ ngữ không phù hợp, vui lòng chỉnh sửa.");
    }

    public async Task FlagPostAsync(ModerationCheck result, Guid userId, Guid semesterId, Guid postId, CancellationToken ct)
    {
        if (result.MatchedTerms.Count > 0)
            await CreateAutomaticReportAsync(result, userId, semesterId, postId, "Nội dung cần được moderator kiểm tra.", ct);
    }

    public async Task<string> GetRemovalReasonAsync(Guid postId, Guid userId, CancellationToken ct)
    {
        var post = await reports.FindPostAsync(postId, ct);
        if (post is null || post.UserId != userId || post.Status != "removed")
            throw new NotFoundException("Không tìm thấy thông tin gỡ bài.");
        return await reports.FindRemovalReasonAsync(postId, ct) ?? "Bài đăng đã bị gỡ.";
    }

    public async Task<Guid> ReportPostAsync(Guid postId, Guid userId, string? reason, CancellationToken ct)
    {
        var explanation = RequireText(reason, 500, "lý do báo cáo");
        var target = await reports.FindPostAsync(postId, ct);
        if (target is null || target.Status == "removed")
            throw new NotFoundException("Không tìm thấy bài đăng.");
        if (target.UserId == userId)
            throw new BadRequestException("Bạn không thể báo cáo bài đăng của mình.");
        var id = await reports.AddReportAsync(userId, target.UserId, postId, target.SemesterId, "user", explanation,
            target.Snapshot, [], ct);
        await notifier.NotifyReportAsync(id, ct);
        return id;
    }

    public async Task ResolveAsync(Guid reportId, Guid actorId, ResolveReportRequest request, CancellationToken ct)
    {
        var reason = RequireText(request.Reason, 500, "lý do xử lý");
        var resolution = request.Resolution;
        if (resolution is not ("dismissed" or "content_removed" or "warned" or "locked"))
            throw new BadRequestException("Cách xử lý báo cáo không hợp lệ.");
        if (request.LockDays is <= 0 or > 365)
            throw new BadRequestException("Thời hạn khóa phải từ 1 đến 365 ngày.");
        var isAdmin = await permissions.IsAdminAsync(actorId, ct);
        var (target, released, revoked, removedPostId) = await unitOfWork.ExecuteAsync(async () =>
        {
            var report = await reports.FindReportAsync(reportId, ct) ?? throw new NotFoundException("Không tìm thấy báo cáo.");
            await reports.ResolveAsync(reportId, actorId, resolution, reason, ct);
            if (resolution == "content_removed")
            {
                if (report.PostId is not Guid postId)
                    throw new ConflictException("Báo cáo này không gắn với bài đăng.");
                await reports.RemovePostAsync(postId, ct);
            }

            IReadOnlyList<Guid> releasedGroups = [];
            IReadOnlyList<(Guid InvitationId, Guid GroupId)> revokedInvitations = [];
            if (resolution is "warned" or "locked")
            {
                if (report.TargetUserId is not Guid userId || userId == actorId
                    || !await groups.LockMembershipUserAsync(userId, ct)
                    || await users.GetAdminDetailAsync(userId, ct) is not { } account
                    || (!isAdmin && account.Role != RoleNames.Student))
                    throw new ForbiddenException("Bạn không có quyền xử lý tài khoản này.");

                var endsAt = resolution == "locked" && request.LockDays is int days ? DateTime.UtcNow.AddDays(days) : (DateTime?)null;
                if (resolution == "locked" && await reports.FindActiveLockAsync(userId, ct) is not null)
                    throw new ConflictException("Tài khoản đã có lệnh khóa đang hiệu lực.");
                await reports.AddSanctionAsync(userId, actorId, reportId, resolution == "locked" ? "lock" : "warning", reason, endsAt, ct);
                if (resolution == "locked")
                {
                    await accounts.RevokeSessionsAsync(userId, ct);
                    if (account.Role == RoleNames.Student)
                    {
                        releasedGroups = await reports.ReleaseCurrentSeatAsync(userId, ct);
                        if (account.Semester?.SemesterId is Guid semesterId)
                        {
                            await posts.DeleteProfilePostsForUserAsync(userId, semesterId, ct);
                            await posts.WithdrawPendingApplicationsForUserInSemesterAsync(userId, semesterId, ct);
                            revokedInvitations = await invitations.RevokePendingForUserInSemesterAsync(userId, semesterId, null, ct);
                        }
                    }
                }
            }
            return (report.TargetUserId, releasedGroups, revokedInvitations, resolution == "content_removed" ? report.PostId : null);
        }, ct);

        if (removedPostId is Guid removedId)
        {
            await forumNotifier.TryNotifyAsync(new ForumChangeDto("recruitment", removedId, "deleted", actorId), logger, ct);
            await forumNotifier.TryNotifyAsync(new ForumChangeDto("profile", removedId, "deleted", actorId), logger, ct);
        }
        if (resolution == "locked" && target is Guid lockedId)
            sessions.Disconnect(lockedId);

        foreach (var invitation in revoked)
            await invitationNotifier.NotifyGroupPendingAsync(invitation.GroupId, ct);
        foreach (var groupId in released)
            await activity.LogAsync(new ActivityLogCreateRequest(actorId, "group", "GROUP_MEMBER_REMOVED_BY_SANCTION")
            {
                GroupId = groupId,
                EntityId = groupId,
                TargetUserId = target,
                Message = "Một thành viên đã được gỡ khỏi nhóm sau khi tài khoản bị khóa.",
                NotifyGroup = true
            }, ct);

        await activity.LogAsync(new ActivityLogCreateRequest(actorId, "moderation", "MODERATION_REPORT_RESOLVED")
        {
            EntityId = reportId,
            TargetUserId = target,
            Message = resolution == "warned" ? $"Cảnh cáo nội dung: {reason}" : "Đã xử lý báo cáo vi phạm.",
            Metadata = new { resolution, reason, releasedGroups = released },
            NotifyUserIds = target is Guid recipient && resolution is ("warned" or "content_removed") ? [recipient] : null
        }, ct);
    }

    public Task<IReadOnlyList<AccountSanctionDto>> ListSanctionsAsync(Guid userId, CancellationToken ct)
        => reports.ListSanctionsAsync(userId, ct);

    public async Task RevokeLockAsync(Guid id, Guid actorId, string? reason, CancellationToken ct)
    {
        var explanation = RequireText(reason, 500, "lý do mở khóa");
        await reports.RevokeLockAsync(id, actorId, explanation, await permissions.IsAdminAsync(actorId, ct), ct);
        await activity.LogAsync(new ActivityLogCreateRequest(actorId, "moderation", "ACCOUNT_LOCK_REVOKED")
        {
            EntityId = id,
            Message = "Đã mở khóa tài khoản.",
            Metadata = new { reason = explanation }
        }, ct);
    }

    private async Task CreateAutomaticReportAsync(ModerationCheck check, Guid userId, Guid semesterId, Guid? postId,
        string reason, CancellationToken ct)
    {
        var id = await reports.AddReportAsync(userId, userId, postId, semesterId, "auto", reason,
            check.Snapshot, check.MatchedTerms, ct);
        await notifier.NotifyReportAsync(id, ct);
    }

    private static string RequireText(string? input, int max, string label)
    {
        var value = input?.Trim();
        return string.IsNullOrEmpty(value) || value.Length > max
            ? throw new BadRequestException($"Vui lòng nhập {label} tối đa {max} ký tự.")
            : value;
    }
}
