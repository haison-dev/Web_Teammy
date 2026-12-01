using Teammy.Application.Posts.Dtos;

namespace Teammy.Application.Posts.Services;

public interface IRecruitmentPostService
{
    Task<Guid> CreateAsync(Guid currentUserId, CreateRecruitmentPostRequest req, CancellationToken ct);
    Task<IReadOnlyList<RecruitmentPostViewDto<RecruitmentPostGroupDto>>> ListAsync(string? skills, Guid? majorId, string? status, Guid? currentUserId, CancellationToken ct);
    Task<IReadOnlyList<RecruitmentPostViewDto<RecruitmentPostGroupDto>>> ListByGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task<RecruitmentPostViewDto<RecruitmentPostGroupDto>> GetAsync(Guid id, Guid? currentUserId, CancellationToken ct);
    Task<IReadOnlyList<RecruitmentPostViewDto<AppliedPostGroupDto>>> ListAppliedByUserAsync(Guid currentUserId, CancellationToken ct);
    Task ApplyAsync(Guid postId, Guid userId, string? message, CancellationToken ct);
    Task<IReadOnlyList<ApplicationDto>> ListApplicationsAsync(Guid postId, Guid currentUserId, CancellationToken ct);
    Task UpdateAsync(Guid postId, Guid currentUserId, UpdateRecruitmentPostRequest req, CancellationToken ct);
    Task DeleteAsync(Guid postId, Guid currentUserId, CancellationToken ct);
    Task AcceptAsync(Guid postId, Guid appId, Guid currentUserId, CancellationToken ct);
    Task RejectAsync(Guid postId, Guid appId, Guid currentUserId, CancellationToken ct);
    Task WithdrawAsync(Guid postId, Guid appId, Guid currentUserId, CancellationToken ct);
}
