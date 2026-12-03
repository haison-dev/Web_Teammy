namespace Teammy.Application.Moderation;

public sealed record BannedTermDto(Guid Id, string Term, string Language, string Severity, bool IsActive);
public sealed record SaveBannedTermRequest(string? Term, string? Language, string? Severity, bool IsActive = true);
public sealed record SubmitPostReportRequest(string? Reason);
public sealed record ResolveReportRequest(string? Resolution, string? Reason, int? LockDays);
public sealed record RevokeSanctionRequest(string? Reason);
public sealed record ModerationCheck(bool Blocked, IReadOnlyList<string> MatchedTerms, string Snapshot);
public sealed record ModerationTarget(Guid PostId, Guid SemesterId, Guid? UserId, string Status, string Snapshot);
public sealed record ModerationReportDto(Guid Id, Guid? PostId, Guid? TargetUserId, string? TargetName,
    Guid? SemesterId, string Status, string Source, string? Reason, string? Snapshot, string? MatchedTerms,
    DateTime CreatedAt, string? Resolution, string? ResolutionNote, int RepeatCount);
public sealed record AccountSanctionDto(Guid Id, Guid UserId, string Type, string Reason,
    DateTime StartsAt, DateTime? EndsAt, DateTime? RevokedAt);

public interface IContentModerationService
{
    Task<ModerationCheck> CheckAsync(string text, CancellationToken ct);
    void Invalidate();
}

public interface IModerationNotifier
{
    Task NotifyReportAsync(Guid reportId, CancellationToken ct);
}

public interface IForumModerationRepository
{
    Task<IReadOnlyList<BannedTermDto>> ListTermsAsync(bool activeOnly, CancellationToken ct);
    Task<Guid> SaveTermAsync(Guid? id, SaveBannedTermRequest request, Guid actorId, CancellationToken ct);
    Task<string?> FindRemovalReasonAsync(Guid postId, CancellationToken ct);
    Task<ModerationTarget?> FindPostAsync(Guid id, CancellationToken ct);
    Task<Guid> AddReportAsync(Guid reporterId, Guid? targetUserId, Guid? postId, Guid? semesterId, string source,
        string reason, string snapshot, IReadOnlyList<string> terms, CancellationToken ct);
    Task<IReadOnlyList<ModerationReportDto>> ListReportsAsync(string? status, string? source,
        Guid? targetUserId, bool repeatOnly, int page, CancellationToken ct);
    Task<ModerationReportDto?> FindReportAsync(Guid id, CancellationToken ct);
    Task<int> CountPendingAsync(CancellationToken ct);
    Task ResolveAsync(Guid id, Guid actorId, string resolution, string reason, CancellationToken ct);
    Task RemovePostAsync(Guid id, CancellationToken ct);
    Task<Guid> AddSanctionAsync(Guid userId, Guid actorId, Guid reportId, string type, string reason,
        DateTime? endsAt, CancellationToken ct);
    Task<IReadOnlyList<AccountSanctionDto>> ListSanctionsAsync(Guid userId, CancellationToken ct);
    Task<AccountSanctionDto?> FindActiveLockAsync(Guid userId, CancellationToken ct);
    Task RevokeLockAsync(Guid id, Guid actorId, string reason, bool actorIsAdmin, CancellationToken ct);
    Task<IReadOnlyList<Guid>> ReleaseCurrentSeatAsync(Guid userId, CancellationToken ct);
}
