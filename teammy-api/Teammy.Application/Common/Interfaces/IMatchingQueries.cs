namespace Teammy.Application.Common.Interfaces;

/// <summary>Sinh viên cùng dữ liệu kỹ năng thô (JSON) dùng để chấm độ phù hợp.</summary>
public sealed record MatchStudent(
    Guid UserId,
    string DisplayName,
    string? AvatarUrl,
    Guid? MajorId,
    string? Skills,
    string? SkillLevels,
    string? DesiredPositionName);

/// <summary>Yêu cầu kỹ năng của một bài tuyển thành viên đang mở.</summary>
public sealed record OpenPostRequirement(
    Guid PostId,
    Guid GroupId,
    Guid? MajorId,
    string? RequiredSkills,
    string? RequiredSkillSpecs);

public sealed record MatchTopic(Guid TopicId, string Title, string? Description, string? Skills);

/// <summary>Truy vấn chỉ đọc cho gợi ý theo kỹ năng và gom nhóm.</summary>
public interface IMatchingQueries
{
    Task<MatchStudent?> GetStudentAsync(Guid userId, CancellationToken ct);

    /// <summary>Thành viên đang hoạt động của nhóm (trưởng nhóm và thành viên).</summary>
    Task<IReadOnlyList<MatchStudent>> ListActiveMembersAsync(Guid groupId, CancellationToken ct);

    /// <summary>Sinh viên của học kỳ chưa thuộc nhóm nào (cùng nguồn với danh sách của điều phối viên).</summary>
    Task<IReadOnlyList<MatchStudent>> ListUnassignedStudentsAsync(Guid semesterId, Guid? majorId, CancellationToken ct);

    /// <summary>Bài tuyển còn mở, chưa quá hạn của nhóm chưa đóng và còn chỗ.</summary>
    Task<IReadOnlyList<OpenPostRequirement>> ListOpenPostRequirementsAsync(Guid semesterId, Guid majorId, CancellationToken ct);

    Task<OpenPostRequirement?> GetPostRequirementAsync(Guid postId, CancellationToken ct);

    /// <summary>Bài tuyển đang mở của nhóm, nếu có.</summary>
    Task<OpenPostRequirement?> GetOpenPostOfGroupAsync(Guid groupId, CancellationToken ct);

    Task<IReadOnlyList<MatchTopic>> ListOpenTopicsAsync(Guid semesterId, Guid majorId, CancellationToken ct);
}
