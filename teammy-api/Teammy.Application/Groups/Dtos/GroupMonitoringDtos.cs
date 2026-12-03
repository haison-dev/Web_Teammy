using Teammy.Application.Mentors.Dtos;

namespace Teammy.Application.Groups.Dtos;

public sealed record GroupMonitoringOverviewDto(Guid? SemesterId, int OverdueTasksThreshold, int FeedbackStaleDays,
    int MentorInvitationStaleDays, int MaxGroupsPerMentor, IReadOnlyList<GroupMonitoringAlertDto> Groups,
    IReadOnlyList<MentorWorkloadDto> MentorsAtCapacity, IReadOnlyList<StaleMentorInvitationDto> StaleMentorInvitations);

public sealed record GroupMonitoringAlertDto(Guid GroupId, string Name, int OverdueTasks, int SlippedMilestones,
    DateTime? LastFeedbackAt, bool FeedbackIsStale, bool AwaitingActivation, int CurrentMembers, int MaxMembers,
    bool HasTopic, bool HasMentor, bool UnderstaffedWithTopic, int InactiveMembers);

public sealed record GroupMonitoringSnapshot(Guid GroupId, string Name, string Status, DateTime CreatedAt, int OverdueTasks,
    int SlippedMilestones, DateTime? LastFeedbackAt, int CurrentMembers, int MaxMembers, bool HasTopic, bool HasMentor, int InactiveMembers);

public sealed record StaleMentorInvitationDto(Guid InvitationId, Guid GroupId, string GroupName, string MentorName, string TopicTitle, DateTime CreatedAt);

public sealed record UnassignedStudentDto(Guid UserId, string DisplayName, string? MajorName, string? PositionName);

public sealed record UnassignedStudentsPageDto(IReadOnlyList<UnassignedStudentDto> Items, int Total, int Page, int PageSize);
