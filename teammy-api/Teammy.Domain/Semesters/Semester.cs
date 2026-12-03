namespace Teammy.Domain.Semesters;

public sealed class Semester
{
    public Guid SemesterId { get; set; }
    public string Season { get; set; } = default!;
    public int Year { get; set; }

    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }

    public bool IsActive { get; set; }

    public SemesterPolicy? Policy { get; set; }

    public SemesterPhase GetPhase(DateTime nowUtc)
    {
        if (Policy == null) return SemesterPhase.Unknown;

        return GetPhase(DateOnly.FromDateTime(nowUtc), DateOnly.FromDateTime(EndDate),
            DateOnly.FromDateTime(Policy.TeamSelfSelectStart), DateOnly.FromDateTime(Policy.TeamSelfSelectEnd),
            DateOnly.FromDateTime(Policy.TeamSuggestStart), DateOnly.FromDateTime(Policy.TopicSelfSelectStart),
            DateOnly.FromDateTime(Policy.TopicSelfSelectEnd), DateOnly.FromDateTime(Policy.TopicSuggestStart));
    }

    public static SemesterPhase GetPhase(DateOnly today, DateOnly semesterEnd,
        DateOnly teamSelfStart, DateOnly teamSelfEnd, DateOnly teamSuggestStart,
        DateOnly topicSelfStart, DateOnly topicSelfEnd, DateOnly topicSuggestStart)
    {
        if (teamSelfStart == default || teamSelfEnd == default || topicSelfStart == default || topicSelfEnd == default)
            return SemesterPhase.Unknown;

        if (today > semesterEnd) return SemesterPhase.Finished;
        if (today < teamSelfStart) return SemesterPhase.BeforeTeamSelection;
        if (today <= teamSelfEnd) return SemesterPhase.TeamSelfSelection;
        if (today < topicSelfStart)
            return today >= teamSuggestStart ? SemesterPhase.TeamSuggesting : SemesterPhase.Unknown;
        if (today <= topicSelfEnd) return SemesterPhase.TopicSelfSelection;

        return today >= topicSuggestStart ? SemesterPhase.TopicSuggesting : SemesterPhase.Unknown;
    }
}
