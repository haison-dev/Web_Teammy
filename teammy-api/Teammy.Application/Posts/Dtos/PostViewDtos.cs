using System.Text.Json.Serialization;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Posts.Dtos;

/// <summary>Bài tuyển thành viên theo dạng giao diện nhận. Phần nhóm khác nhau giữa các màn hình.</summary>
public sealed record RecruitmentPostViewDto<TGroup>(
    Guid Id,
    string Type,
    string Status,
    string Title,
    string? Description,
    [property: JsonPropertyName("position_needed")] string? PositionNeeded,
    IReadOnlyList<string>? Skills,
    DateTime CreatedAt,
    DateTime? ApplicationDeadline,
    int CurrentMembers,
    int ApplicationsCount,
    bool HasApplied,
    Guid? MyApplicationId,
    string? MyApplicationStatus,
    PostSemesterDto? Semester,
    PostUserDto? Mentor,
    TGroup? Group,
    PostMajorDto? Major,
    PostTopicDto? Topic,
    string? TopicName
) where TGroup : class;

/// <summary>Nhóm kèm trưởng nhóm và các thành viên khác.</summary>
public sealed record RecruitmentPostGroupDto(
    Guid GroupId,
    Guid SemesterId,
    Guid? MentorId,
    string Name,
    string? Description,
    string Status,
    int MaxMembers,
    Guid? MajorId,
    Guid? TopicId,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    GroupMemberDto? Leader,
    IReadOnlyList<GroupMemberDto>? Members,
    PostUserDto? Mentor
);

/// <summary>Nhóm của bài đăng đã ứng tuyển; chỉ cần id thành viên.</summary>
public sealed record AppliedPostGroupDto(
    Guid GroupId,
    Guid SemesterId,
    Guid? MentorId,
    string Name,
    string? Description,
    string Status,
    int MaxMembers,
    Guid? MajorId,
    Guid? TopicId,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    Guid[]? MemberUserIds,
    [property: JsonPropertyName("leader_user_id")] Guid? LeaderUserId,
    PostUserDto? Mentor
);

/// <summary>Bài hồ sơ của sinh viên theo dạng giao diện nhận.</summary>
public sealed record ProfilePostViewDto(
    Guid Id,
    string Type,
    string Status,
    string Title,
    string? Description,
    [property: JsonPropertyName("position_needed")] string? PositionNeeded,
    DateTime CreatedAt,
    bool HasApplied,
    Guid? MyApplicationId,
    string? MyApplicationStatus,
    PostSemesterDto? Semester,
    ProfilePostUserDto? User,
    PostMajorDto? Major,
    PostUserGroupDto? UserGroup
);

/// <summary>Nhóm mà tác giả bài hồ sơ đang tham gia.</summary>
public sealed record PostUserGroupDto(Guid GroupId, Guid[]? MemberUserIds);
