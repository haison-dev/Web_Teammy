namespace Teammy.Application.Announcements.Dtos;

public sealed record UnassignedStudentSnapshot(
    Guid UserId,
    string DisplayName,
    Guid? MajorId,
    string? PrimaryRole,
    string? SkillsJson
);

public sealed record GroupOverviewSnapshot(
    Guid GroupId,
    Guid? MajorId,
    string Name,
    string? Description,
    int MaxMembers,
    int CurrentMembers,
    Guid? TopicId,
    Guid? MentorId,
    string Status
);
