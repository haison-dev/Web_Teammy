namespace Teammy.Application.Mentors.Dtos;

/// <summary>Bộ lọc danh sách mentor. Không truyền học kỳ thì lấy học kỳ hiện tại của người xem, rồi tới học kỳ đang mở.</summary>
public sealed class MentorDirectoryQuery
{
    public Guid? SemesterId { get; init; }
    public Guid? MajorId { get; init; }
    /// <summary>Tìm theo tên, lĩnh vực chuyên môn, bộ môn hoặc tên đề tài.</summary>
    public string? Q { get; init; }
    /// <summary>Chỉ lấy mentor còn nhận thêm nhóm trong học kỳ.</summary>
    public bool AvailableOnly { get; init; }
}

public sealed record MentorTopicDto(Guid TopicId, string Title, string Status);

/// <summary>Một mentor trong danh sách cho sinh viên; không kèm email vì sinh viên liên hệ qua tin nhắn.</summary>
public sealed record MentorDirectoryItemDto(
    Guid MentorId,
    string DisplayName,
    string? AvatarUrl,
    string? AcademicTitle,
    string? Department,
    Guid? MajorId,
    string? MajorName,
    /// <summary>Lĩnh vực chuyên môn trong hồ sơ giảng viên.</summary>
    IReadOnlyList<string> ResearchAreas,
    IReadOnlyList<MentorTopicDto> Topics,
    int GroupCount,
    int MaxGroups,
    bool IsAvailable);

public sealed record MentorDirectoryDto(Guid? SemesterId, IReadOnlyList<MentorDirectoryItemDto> Mentors);

/// <summary>Dữ liệu thô của một mentor trong học kỳ, do tầng truy vấn trả về.</summary>
public sealed record MentorDirectoryRow(
    Guid MentorId,
    string DisplayName,
    string? AvatarUrl,
    string? AcademicTitle,
    string? Department,
    Guid? MajorId,
    string? MajorName,
    /// <summary>Lĩnh vực chuyên môn trong hồ sơ giảng viên.</summary>
    IReadOnlyList<string> ResearchAreas,
    IReadOnlyList<MentorTopicDto> Topics,
    int GroupCount);
