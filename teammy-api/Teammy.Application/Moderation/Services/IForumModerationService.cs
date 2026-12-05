namespace Teammy.Application.Moderation.Services;

public interface IForumModerationService
{
    Task<IReadOnlyList<ModerationReportDto>> ListReportsAsync(string? status, string? source,
        Guid? targetUserId, bool repeatOnly, int page, CancellationToken ct);
    Task<IReadOnlyList<BannedTermDto>> ListTermsAsync(CancellationToken ct);
    Task<Guid> SaveTermAsync(Guid? id, SaveBannedTermRequest request, Guid actorId, CancellationToken ct);
    Task<int> ImportTermsAsync(Stream file, Guid actorId, CancellationToken ct);
    /// <summary>Kiểm tra nội dung bài đăng; nội dung bị chặn thì tạo báo cáo tự động rồi ném lỗi.</summary>
    Task<ModerationCheck> CheckPostAsync(Guid userId, Guid semesterId, Guid? postId, CancellationToken ct, params string?[] fields);
    Task FlagPostAsync(ModerationCheck result, Guid userId, Guid semesterId, Guid postId, CancellationToken ct);
    Task<string> GetRemovalReasonAsync(Guid postId, Guid userId, CancellationToken ct);
    Task<Guid> ReportPostAsync(Guid postId, Guid userId, string? reason, CancellationToken ct);
    Task ResolveAsync(Guid reportId, Guid actorId, ResolveReportRequest request, CancellationToken ct);
    Task<IReadOnlyList<AccountSanctionDto>> ListSanctionsAsync(Guid userId, CancellationToken ct);
    Task RevokeLockAsync(Guid id, Guid actorId, string? reason, CancellationToken ct);
}
