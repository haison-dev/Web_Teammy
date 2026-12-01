using Teammy.Application.Posts.Dtos;

namespace Teammy.Application.Groups.Dtos;

/// <summary>Thông tin nhóm đầy đủ cho trang chi tiết.</summary>
public sealed record GroupDetailViewDto(
    Guid Id,
    string Name,
    string? Description,
    string Status,
    int MaxMembers,
    int CurrentMembers,
    IReadOnlyList<string>? Skills,
    PostSemesterDto? Semester,
    PostMajorDto? Major,
    PostTopicDtoDetail? Topic,
    GroupMentorDto? Mentor,
    IReadOnlyList<GroupMentorDto> Mentors,
    GroupMemberDto? Leader,
    IReadOnlyList<GroupMemberDto> Members
);

/// <summary>Một nhóm của người dùng hiện tại, kèm vai trò của họ trong nhóm.</summary>
public sealed record MyGroupViewDto(
    Guid Id,
    string Name,
    string? Description,
    string Status,
    int MaxMembers,
    int CurrentMembers,
    string Role,
    IReadOnlyList<string>? Skills,
    Guid[]? MentorIds,
    PostSemesterDto? Semester,
    PostMajorDto? Major,
    PostTopicDto? Topic,
    GroupMentorDto? Mentor,
    IReadOnlyList<GroupMentorDto> Mentors,
    GroupMemberDto? Leader,
    IReadOnlyList<GroupMemberDto> Members
);
