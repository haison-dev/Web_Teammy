using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Groups.Dtos;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Groups.Services;

public sealed class GroupMonitoringService(
    ISemesterReadOnlyQueries semesters,
    IGroupMonitoringQueries queries,
    IMentorQueries mentors) : IGroupMonitoringService
{
    private const int OverdueTasksThreshold = 2;
    private const int FeedbackStaleDays = 14;
    private const int MentorInvitationStaleDays = 3;
    private const int StudentsPageSize = 25;

    public async Task<GroupMonitoringOverviewDto> GetOverviewAsync(Guid? semesterId, CancellationToken ct)
    {
        var semester = await ResolveSemesterAsync(semesterId, ct);
        if (semester is null)
            return new(null, OverdueTasksThreshold, FeedbackStaleDays, MentorInvitationStaleDays, MentorPolicy.DefaultMaxGroupsPerSemester, [], [], []);

        var now = DateTime.UtcNow;
        var pastTopicSelection = semester.Policy is { } policy && DateOnly.FromDateTime(now) > policy.TopicSelfSelectEnd;
        var feedbackCutoff = now.AddDays(-FeedbackStaleDays);
        var snapshots = await queries.ListOpenGroupSnapshotsAsync(semester.SemesterId, now, ct);
        var alerts = snapshots.Select(group => new GroupMonitoringAlertDto(group.GroupId, group.Name, group.OverdueTasks,
            group.SlippedMilestones, group.LastFeedbackAt,
            (group.Status is "active" or "pending_close") && group.HasMentor
                && (group.LastFeedbackAt ?? group.CreatedAt) <= feedbackCutoff,
            pastTopicSelection && group.Status == "recruiting", group.CurrentMembers, group.MaxMembers, group.HasTopic, group.HasMentor,
            group.HasTopic && semester.Policy is { } sizePolicy && group.CurrentMembers < sizePolicy.DesiredGroupSizeMin,
            group.InactiveMembers))
            .Where(group => group.OverdueTasks >= OverdueTasksThreshold || group.SlippedMilestones > 0
                || group.FeedbackIsStale || group.AwaitingActivation || group.UnderstaffedWithTopic || group.InactiveMembers > 0)
            .ToList();

        var maxGroups = semester.Policy?.MaxGroupsPerMentor ?? MentorPolicy.DefaultMaxGroupsPerSemester;
        var mentorsAtCapacity = await mentors.ListAtCapacityAsync(semester.SemesterId, maxGroups, ct);
        var staleInvitations = await queries.ListStaleMentorInvitationsAsync(semester.SemesterId,
            now.AddDays(-MentorInvitationStaleDays), now, ct);

        return new(semester.SemesterId, OverdueTasksThreshold, FeedbackStaleDays, MentorInvitationStaleDays,
            maxGroups, alerts, mentorsAtCapacity, staleInvitations);
    }

    public async Task<UnassignedStudentsPageDto> ListUnassignedStudentsAsync(Guid? semesterId, int page, CancellationToken ct)
    {
        var semester = await ResolveSemesterAsync(semesterId, ct);
        return semester is null
            ? new UnassignedStudentsPageDto([], 0, 1, StudentsPageSize)
            : await queries.ListUnassignedStudentsAsync(semester.SemesterId, Math.Max(page, 1), StudentsPageSize, ct);
    }

    private async Task<SemesterDetailDto?> ResolveSemesterAsync(Guid? semesterId, CancellationToken ct)
        => semesterId is Guid id
            ? await semesters.GetByIdAsync(id, ct) ?? throw new NotFoundException("Không tìm thấy học kỳ.")
            : await semesters.GetActiveAsync(ct);
}
