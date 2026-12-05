using Teammy.Application.Matching.Dtos;

namespace Teammy.Application.Matching.Services;

public interface IRecommendationService
{
    /// <summary>Bài tuyển phù hợp với kỹ năng của sinh viên, đã xếp hạng. Bài không đạt điều kiện bắt buộc bị loại.</summary>
    Task<IReadOnlyList<RecommendedPostDto>> RecommendPostsAsync(Guid userId, int limit, CancellationToken ct);

    /// <summary>Sinh viên chưa có nhóm phù hợp với bài tuyển của nhóm (mặc định là bài đang mở). Chỉ trưởng nhóm được xem.</summary>
    Task<RecommendedCandidatesDto> RecommendCandidatesAsync(Guid groupId, Guid userId, Guid? postId, CancellationToken ct);

    /// <summary>Đề tài đang mở phù hợp với các thành viên đã vào nhóm. Thành viên nhóm được xem.</summary>
    Task<IReadOnlyList<RecommendedTopicDto>> RecommendTopicsAsync(Guid groupId, Guid userId, CancellationToken ct);

    /// <summary>Yêu cầu kỹ năng của một bài tuyển.</summary>
    Task<IReadOnlyList<SkillRequirementDto>> GetPostRequirementsAsync(Guid postId, CancellationToken ct);
}
