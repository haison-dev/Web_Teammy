namespace Teammy.Application.Common.Interfaces;

public interface ITopicMentorService
{
    Task ReplaceMentorsAsync(Guid topicId, IReadOnlyList<Guid> mentorIds, CancellationToken ct);
}
