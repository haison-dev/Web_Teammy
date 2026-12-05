using System.Text.Json;

namespace Teammy.Application.Users.Dtos;

public sealed record UserProfileDto(
    Guid UserId,
    string Email,
    string DisplayName,
    string? Phone,
    string? Gender,
    string? StudentCode,
    Guid? MajorId,
    string? MajorName,
    double? Gpa,
    Guid? DesiredPositionId,
    string? DesiredPositionName,
    JsonElement? Skills,
    bool SkillsCompleted,
    string? AvatarUrl,
    string? PortfolioUrl,
    /// <summary>Vai trò chính: student | mentor | moderator | admin.</summary>
    string Role = "student",
    /// <summary>Hồ sơ giảng viên / cán bộ; null với sinh viên.</summary>
    StaffProfileDto? Staff = null,
    /// <summary>Cấp độ 1–4 của từng kỹ năng đã chọn; thiếu khóa nghĩa là chưa tự đánh giá.</summary>
    IReadOnlyDictionary<string, int>? SkillLevels = null
);

public sealed record StaffProfileDto(
    string? AcademicTitle,
    string? Department,
    IReadOnlyList<string> ResearchAreas,
    string? Bio,
    string? OfficeHours);

/// <summary>Cập nhật hồ sơ của mentor, điều phối viên, quản trị viên. PortfolioUrl là trang cá nhân / Google Scholar.</summary>
public sealed record UpdateStaffProfileRequest(
    string DisplayName,
    string? Phone,
    Guid? MajorId,
    string? AcademicTitle,
    string? Department,
    IReadOnlyList<string>? ResearchAreas,
    string? Bio,
    string? OfficeHours,
    string? PortfolioUrl);

/// <summary>Dữ liệu đã chuẩn hóa để ghi hồ sơ giảng viên.</summary>
public sealed record StaffProfileWrite(
    string DisplayName,
    string? Phone,
    Guid? MajorId,
    string? AcademicTitle,
    string? Department,
    string? ResearchAreasJson,
    string? Bio,
    string? OfficeHours,
    string? PortfolioUrl);

public sealed record UpdateUserProfileRequest(
    string DisplayName,
    string? Phone,
    string? Gender,
    JsonElement? Skills,
    bool SkillsCompleted,
    string? PortfolioUrl,
    Guid? DesiredPositionId,
    /// <summary>Cấp độ 1–4 theo mã kỹ năng. Bỏ trống thì giữ nguyên cấp độ đang lưu của các kỹ năng còn chọn.</summary>
    IReadOnlyDictionary<string, int>? SkillLevels = null
);
