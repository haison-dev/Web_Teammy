using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence;

namespace Teammy.Infrastructure.Topics;

public sealed class TopicMentorService : ITopicMentorService
{
    private readonly AppDbContext _db;

    public TopicMentorService(AppDbContext db)
    {
        _db = db;
    }

    public async Task ReplaceMentorsAsync(Guid topicId, IReadOnlyList<Guid> mentorIds, CancellationToken ct)
    {
        var topic = await _db.Topics
            .Include(t => t.Mentors)
            .FirstOrDefaultAsync(t => t.TopicId == topicId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề tài.");

        topic.Mentors.Clear();

        if (mentorIds.Count > 0)
        {
            var distinctIds = mentorIds
                .Where(id => id != Guid.Empty)
                .Distinct()
                .ToList();

            if (distinctIds.Count > 0)
            {
                var mentors = await _db.Users
                    .Where(u => distinctIds.Contains(u.UserId) && u.IsActive)
                    .ToListAsync(ct);

                foreach (var m in mentors)
                    topic.Mentors.Add(m);
            }
        }

        await _db.SaveChangesAsync(ct);
    }
}
