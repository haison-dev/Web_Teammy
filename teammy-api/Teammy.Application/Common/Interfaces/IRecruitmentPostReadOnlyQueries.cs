using Teammy.Application.Posts.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IRecruitmentPostReadOnlyQueries
{
    Task<bool> HasOtherOpenGroupPostAsync(Guid groupId, Guid postId, CancellationToken ct);

    Task<Guid?> GetActiveSemesterIdAsync(CancellationToken ct);

    Task<RecruitmentPostDetailDto?> GetAsync(Guid id, ExpandOptions expand, Guid? currentUserId, CancellationToken ct);

    Task<IReadOnlyList<RecruitmentPostSummaryDto>> ListAsync(string? skills, Guid? majorId, string? status, ExpandOptions expand, Guid? currentUserId, CancellationToken ct);

    Task<IReadOnlyList<RecruitmentPostSummaryDto>> ListByGroupAsync(Guid groupId, ExpandOptions expand, Guid? currentUserId, CancellationToken ct);

    // Bài hồ sơ (sinh viên đang tìm nhóm)
    Task<IReadOnlyList<ProfilePostSummaryDto>> ListProfilePostsAsync(string? skills, Guid? majorId, string? status, ExpandOptions expand, Guid? currentUserId, CancellationToken ct);

    Task<ProfilePostDetailDto?> GetProfilePostAsync(Guid id, ExpandOptions expand, Guid? currentUserId, CancellationToken ct);

    Task<IReadOnlyList<ApplicationDto>> ListApplicationsAsync(Guid postId, CancellationToken ct);

    Task<(Guid? GroupId, Guid SemesterId, Guid? OwnerUserId, DateTime? ApplicationDeadline, string Status)> GetPostOwnerAsync(Guid postId, CancellationToken ct);

    Task<IReadOnlyList<RecruitmentPostSummaryDto>> ListAppliedByUserAsync(Guid userId, ExpandOptions expand, CancellationToken ct);
    Task<(Guid ApplicationId, string Status)?> FindApplicationByPostAndUserAsync(Guid postId, Guid userId, CancellationToken ct);
    Task<(Guid ApplicationId, string Status)?> FindApplicationByPostAndGroupAsync(Guid postId, Guid groupId, CancellationToken ct);
    Task<IReadOnlyList<ProfilePostInvitationDto>> ListProfileInvitationsAsync(Guid ownerUserId, string? status, CancellationToken ct);
    Task<ProfilePostInvitationDetail?> GetProfileInvitationAsync(Guid candidateId, Guid ownerUserId, CancellationToken ct);
}
