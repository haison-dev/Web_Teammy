using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class ChatRepository(AppDbContext db) : IChatRepository
{
    public async Task<Guid> EnsureGroupSessionAsync(Guid groupId, CancellationToken ct)
    {
        var sessionIds = db.ChatSessions.AsNoTracking()
            .Where(s => s.GroupId == groupId && s.Type == "group")
            .Select(s => (Guid?)s.ChatSessionId);
        var existing = await sessionIds.SingleOrDefaultAsync(ct);
        if (existing.HasValue) return existing.Value;

        // Sĩ số tại thời điểm tạo phiên. Nhóm có nhiều mentor vẫn chỉ cộng một.
        var members = await db.Groups.Where(g => g.GroupId == groupId)
            .Select(g => (int?)(g.GroupMembers.Count(m => m.Status == "member" || m.Status == "leader")
                + (g.Mentors.Any() ? 1 : 0)))
            .SingleOrDefaultAsync(ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        var session = new ChatSession
        {
            ChatSessionId = Guid.NewGuid(),
            Type = "group",
            GroupId = groupId,
            Members = members,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            LastMessage = null,
            IsPinned = false,
            PinnedAt = null
        };
        db.ChatSessions.Add(session);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException ex) when (ex.Violates(AppDbContext.GroupChatIndex))
        {
            db.Entry(session).State = EntityState.Detached;
            var fallback = await sessionIds.SingleOrDefaultAsync(ct);
            if (fallback.HasValue) return fallback.Value;
            throw;
        }
        return session.ChatSessionId;
    }

    public async Task<Guid> EnsureDirectSessionAsync(Guid userAId, Guid userBId, CancellationToken ct)
    {
        Guid smaller = userAId.CompareTo(userBId) <= 0 ? userAId : userBId;
        Guid larger = userAId.CompareTo(userBId) <= 0 ? userBId : userAId;

        var existing = await db.ChatSessions.AsNoTracking()
            .Where(s => s.Type == "dm" && s.ParticipantA == smaller && s.ParticipantB == larger)
            .Select(s => (Guid?)s.ChatSessionId)
            .FirstOrDefaultAsync(ct);
        if (existing.HasValue) return existing.Value;

        var session = new ChatSession
        {
            ChatSessionId = Guid.NewGuid(),
            Type = "dm",
            GroupId = null,
            ParticipantA = smaller,
            ParticipantB = larger,
            Members = 2,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            LastMessage = null,
            IsPinned = false,
            PinnedAt = null
        };
        db.ChatSessions.Add(session);
        db.ChatSessionParticipants.Add(new ChatSessionParticipant { ChatSessionId = session.ChatSessionId, UserId = smaller, JoinedAt = DateTime.UtcNow });
        db.ChatSessionParticipants.Add(new ChatSessionParticipant { ChatSessionId = session.ChatSessionId, UserId = larger, JoinedAt = DateTime.UtcNow });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DuplicateKeyException)
        {
            var fallback = await db.ChatSessions.AsNoTracking()
                .Where(s => s.Type == "dm" && s.ParticipantA == smaller && s.ParticipantB == larger)
                .Select(s => (Guid?)s.ChatSessionId)
                .FirstOrDefaultAsync(ct);
            if (fallback.HasValue) return fallback.Value;
            throw;
        }
        return session.ChatSessionId;
    }

    public async Task<IReadOnlyList<ChatMessageDto>> ListMessagesAsync(Guid chatSessionId, int limit, int offset, CancellationToken ct)
    {
        var q =
            from m in db.Messages.AsNoTracking()
            join u in db.Users.AsNoTracking() on m.SenderId equals u.UserId
            where m.ChatSessionId == chatSessionId
            orderby m.CreatedAt descending
            select new ChatMessageDto(
                m.MessageId,
                u.UserId,
                u.DisplayName ?? string.Empty,
                u.Email ?? string.Empty,
                u.AvatarUrl,
                m.Type,
                m.IsDeleted ? "[deleted]" : m.Content,
                m.CreatedAt,
                m.IsPinned,
                m.PinnedBy,
                m.PinnedAt,
                m.IsDeleted,
                m.DeletedBy,
                m.DeletedAt);

        var list = await q.Skip(offset).Take(limit).ToListAsync(ct);
        list.Reverse();
        return list;
    }

    public async Task<ChatMessageDto> AddMessageAsync(Guid chatSessionId, Guid senderUserId, string content, string? type, CancellationToken ct)
    {
        var msg = new Message
        {
            MessageId = Guid.NewGuid(),
            ChatSessionId = chatSessionId,
            SenderId = senderUserId,
            Type = type,
            Content = content,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        db.Messages.Add(msg);

        var session = await db.ChatSessions.FirstOrDefaultAsync(s => s.ChatSessionId == chatSessionId, ct);
        if (session is not null)
        {
            session.UpdatedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);

        return await ProjectMessageAsync(msg.MessageId, ct);
    }

    public async Task<IReadOnlyList<ConversationSummaryDto>> ListConversationsAsync(Guid userId, CancellationToken ct)
    {
        var epoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);

        var sessions = db.ChatSessions.AsNoTracking().Select(s => new
        {
            s.ChatSessionId, s.GroupId, s.Type, s.UpdatedAt, s.IsPinned, s.PinnedAt,
            LastMessage = s.Messages.OrderByDescending(m => m.CreatedAt).ThenByDescending(m => m.MessageId)
                .Select(m => m.IsDeleted ? "Tin nhắn đã xóa" : m.Content).FirstOrDefault()
        });

        var memberGroups =
            from gm in db.GroupMembers.AsNoTracking()
            where gm.UserId == userId && (gm.Status == "member" || gm.Status == "leader")
            join g in db.Groups.AsNoTracking() on gm.GroupId equals g.GroupId
            join s in sessions.Where(s => s.Type == "group") on g.GroupId equals s.GroupId
            join r in db.ChatSessionReads.AsNoTracking()
                .Where(x => x.UserId == userId) on s.ChatSessionId equals r.ChatSessionId into rr
            from r in rr.DefaultIfEmpty()
            select new
            {
                SessionId = s.ChatSessionId,
                Type = "group",
                GroupId = (Guid?)g.GroupId,
                GroupName = g.Name,
                PartnerId = (Guid?)null,
                PartnerName = (string?)null,
                PartnerAvatar = (string?)null,
                s.LastMessage,
                s.UpdatedAt,
                s.IsPinned,
                s.PinnedAt,
                UnreadCount = db.Messages.Count(m =>
                    m.ChatSessionId == s.ChatSessionId
                    && m.SenderId != userId
                    && !m.IsDeleted
                    && m.CreatedAt > (r == null ? epoch : r.LastReadAt))
            };

        var mentorGroups =
            from g in db.Groups.AsNoTracking()
            where g.Mentors.Any(mentor => mentor.UserId == userId)
            join s in sessions.Where(s => s.Type == "group") on g.GroupId equals s.GroupId
            join r in db.ChatSessionReads.AsNoTracking()
                .Where(x => x.UserId == userId) on s.ChatSessionId equals r.ChatSessionId into rr
            from r in rr.DefaultIfEmpty()
            select new
            {
                SessionId = s.ChatSessionId,
                Type = "group",
                GroupId = (Guid?)g.GroupId,
                GroupName = g.Name,
                PartnerId = (Guid?)null,
                PartnerName = (string?)null,
                PartnerAvatar = (string?)null,
                s.LastMessage,
                s.UpdatedAt,
                s.IsPinned,
                s.PinnedAt,
                UnreadCount = db.Messages.Count(m =>
                    m.ChatSessionId == s.ChatSessionId
                    && m.SenderId != userId
                    && !m.IsDeleted
                    && m.CreatedAt > (r == null ? epoch : r.LastReadAt))
            };

        var groupRows = await memberGroups
            .Concat(mentorGroups)
            .ToListAsync(ct);

        var distinctGroupRows = groupRows
            .GroupBy(x => x.SessionId)
            .Select(g => g.OrderByDescending(x => x.UpdatedAt).First())
            .ToList();

        var dmRows = await (
            from s in sessions
            where s.Type == "dm"
            join me in db.ChatSessionParticipants.AsNoTracking() on s.ChatSessionId equals me.ChatSessionId
            where me.UserId == userId
            join other in db.ChatSessionParticipants.AsNoTracking() on s.ChatSessionId equals other.ChatSessionId
            where other.UserId != userId
            join u in db.Users.AsNoTracking() on other.UserId equals u.UserId
            join r in db.ChatSessionReads.AsNoTracking()
                .Where(x => x.UserId == userId) on s.ChatSessionId equals r.ChatSessionId into rr
            from r in rr.DefaultIfEmpty()
            select new
            {
                SessionId = s.ChatSessionId,
                Type = "dm",
                GroupId = (Guid?)null,
                GroupName = (string?)null,
                PartnerId = (Guid?)u.UserId,
                PartnerName = u.DisplayName,
                PartnerAvatar = u.AvatarUrl,
                s.LastMessage,
                s.UpdatedAt,
                s.IsPinned,
                s.PinnedAt,
                UnreadCount = db.Messages.Count(m =>
                    m.ChatSessionId == s.ChatSessionId
                    && m.SenderId != userId
                    && !m.IsDeleted
                    && m.CreatedAt > (r == null ? epoch : r.LastReadAt))
            }
        ).ToListAsync(ct);

        var combined = distinctGroupRows
            .Concat(dmRows)
            .OrderByDescending(x => x.IsPinned)
            .ThenByDescending(x => x.PinnedAt)
            .ThenByDescending(x => x.UpdatedAt)
            .Select(x => new ConversationSummaryDto(
                x.SessionId,
                x.Type,
                x.GroupId,
                x.GroupName,
                x.PartnerId,
                x.PartnerName,
                x.PartnerAvatar,
                x.LastMessage,
                x.UpdatedAt,
                x.UnreadCount,
                x.IsPinned,
                x.PinnedAt))
            .ToList();

        return combined;
    }

    public Task<(string Type, Guid? GroupId)?> GetSessionInfoAsync(Guid chatSessionId, CancellationToken ct)
        => db.ChatSessions.AsNoTracking()
            .Where(s => s.ChatSessionId == chatSessionId)
            .Select(s => new ValueTuple<string, Guid?>(s.Type, s.GroupId))
            .FirstOrDefaultAsync(ct)
            .ContinueWith(t => t.Result == default ? (ValueTuple<string, Guid?>?)null : t.Result, ct);

    public Task<bool> IsParticipantAsync(Guid chatSessionId, Guid userId, CancellationToken ct)
        => db.ChatSessionParticipants.AsNoTracking()
            .AnyAsync(p => p.ChatSessionId == chatSessionId && p.UserId == userId, ct);

    public async Task<(Guid ChatSessionId, Guid SenderId, bool IsDeleted)?> GetMessageMetaAsync(Guid messageId, CancellationToken ct)
    {
        var meta = await db.Messages.AsNoTracking()
            .Where(m => m.MessageId == messageId)
            .Select(m => new { m.ChatSessionId, m.SenderId, m.IsDeleted })
            .FirstOrDefaultAsync(ct);

        return meta is null ? null : (meta.ChatSessionId, meta.SenderId, meta.IsDeleted);
    }

    public async Task<ChatMessageDto> SetMessagePinAsync(Guid chatSessionId, Guid messageId, Guid userId, bool pin, CancellationToken ct)
    {
        var entity = await db.Messages.FirstOrDefaultAsync(m => m.MessageId == messageId && m.ChatSessionId == chatSessionId, ct)
            ?? throw new NotFoundException("Không tìm thấy tin nhắn.");

        entity.IsPinned = pin;
        entity.PinnedBy = pin ? userId : null;
        entity.PinnedAt = pin ? DateTime.UtcNow : null;
        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return await ProjectMessageAsync(messageId, ct);
    }

    public async Task<ChatMessageDto> MarkMessageDeletedAsync(Guid chatSessionId, Guid messageId, Guid userId, CancellationToken ct)
    {
        var entity = await db.Messages.FirstOrDefaultAsync(m => m.MessageId == messageId && m.ChatSessionId == chatSessionId, ct)
            ?? throw new NotFoundException("Không tìm thấy tin nhắn.");
        if (entity.IsDeleted) return await ProjectMessageAsync(messageId, ct);

        entity.IsDeleted = true;
        entity.DeletedBy = userId;
        entity.DeletedAt = DateTime.UtcNow;
        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return await ProjectMessageAsync(messageId, ct);
    }

    public async Task MarkSessionReadAsync(Guid chatSessionId, Guid userId, Guid? messageId, CancellationToken ct)
    {
        var read = await db.ChatSessionReads
            .FirstOrDefaultAsync(r => r.ChatSessionId == chatSessionId && r.UserId == userId, ct);
        if (read is null)
        {
            read = new ChatSessionRead
            {
                ChatSessionId = chatSessionId,
                UserId = userId,
                LastReadAt = DateTime.UtcNow,
                LastReadMessageId = messageId
            };
            db.ChatSessionReads.Add(read);
        }
        else
        {
            read.LastReadAt = DateTime.UtcNow;
            if (messageId.HasValue)
                read.LastReadMessageId = messageId;
        }
        await db.SaveChangesAsync(ct);
    }

    public async Task SetSessionPinAsync(Guid chatSessionId, bool pin, CancellationToken ct)
    {
        var session = await db.ChatSessions.FirstOrDefaultAsync(s => s.ChatSessionId == chatSessionId, ct)
            ?? throw new NotFoundException("Không tìm thấy phiên trò chuyện.");
        session.IsPinned = pin;
        session.PinnedAt = pin ? DateTime.UtcNow : null;
        session.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    private Task<ChatMessageDto> ProjectMessageAsync(Guid messageId, CancellationToken ct)
    {
        return (
            from m in db.Messages.AsNoTracking()
            join u in db.Users.AsNoTracking() on m.SenderId equals u.UserId
            where m.MessageId == messageId
            select new ChatMessageDto(
                m.MessageId,
                u.UserId,
                u.DisplayName ?? string.Empty,
                u.Email ?? string.Empty,
                u.AvatarUrl,
                m.Type,
                m.IsDeleted ? "[deleted]" : m.Content,
                m.CreatedAt,
                m.IsPinned,
                m.PinnedBy,
                m.PinnedAt,
                m.IsDeleted,
                m.DeletedBy,
                m.DeletedAt)
        ).FirstAsync(ct);
    }
}
