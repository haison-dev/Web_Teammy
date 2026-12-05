using Teammy.Application.Posts.Dtos;

namespace Teammy.Application.Matching.Dtos;

/// <summary>
/// Độ phù hợp kỹ năng. <c>MatchPercent</c> là null khi không có yêu cầu nào để chấm; khi đó giao diện ẩn chỉ số.
/// </summary>
public sealed record SkillMatchDto(
    int? MatchPercent,
    IReadOnlyList<string> MatchedSkills,
    IReadOnlyList<string> MissingSkills,
    IReadOnlyList<string> UnratedSkills);

public sealed record RecommendedPostDto(RecruitmentPostViewDto<RecruitmentPostGroupDto> Post, SkillMatchDto Match);

public sealed record RecommendedCandidateDto(
    Guid UserId,
    string DisplayName,
    string? AvatarUrl,
    string? DesiredPositionName,
    SkillMatchDto Match);

/// <summary>Ứng viên gợi ý cho một bài tuyển của nhóm.</summary>
public sealed record RecommendedCandidatesDto(Guid PostId, IReadOnlyList<RecommendedCandidateDto> Items);

public sealed record RecommendedTopicDto(Guid TopicId, string Title, string? Description, SkillMatchDto Match);

/// <summary>Yêu cầu kỹ năng của một bài tuyển, trả về để form chỉnh sửa điền sẵn.</summary>
public sealed record SkillRequirementDto(string Token, int MinLevel, int Weight, bool Required);
