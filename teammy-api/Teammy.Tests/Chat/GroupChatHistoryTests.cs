using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Teammy.Application.Chat.Dtos;
using Teammy.Application.Chat.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence;
using Teammy.Infrastructure.Persistence.Models;
using Teammy.Infrastructure.Persistence.Repositories;
using Xunit.Abstractions;

namespace Teammy.Tests.Chat;

public sealed class GroupChatHistoryTests(ITestOutputHelper output)
{
    [LocalDbFact]
    public async Task Reading_an_existing_group_chat_preserves_activity_and_sending_advances_it()
    {
        await using var fixture = LocalDbTestDatabase.CreateContext("DB10");
        try
        {
            await fixture.Database.MigrateAsync();
            var semester = new Semester { Season = "FALL", Year = 2040 };
            var group = new Group { Semester = semester, Name = "Group", MaxMembers = 5 };
            var leader = NewUser("leader");
            var member = NewUser("member");
            var mentor = NewUser("mentor");
            var otherMentor = NewUser("second-mentor");
            var pending = NewUser("pending");
            fixture.AddRange(
                new GroupMember { Group = group, Semester = semester, User = leader, Status = "leader" },
                new GroupMember { Group = group, Semester = semester, User = member, Status = "member" },
                new GroupMember { Group = group, Semester = semester, User = pending, Status = "pending" },
                new GroupMentor { Group = group, User = mentor, IsPrimary = true },
                new GroupMentor { Group = group, User = otherMentor });
            await fixture.SaveChangesAsync();

            var commands = new List<string>();
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseSqlServer(fixture.Database.GetConnectionString())
                .LogTo(commands.Add, new[] { RelationalEventId.CommandExecuted })
                .Options;
            var notifier = new Notifier();
            GroupChatService Service(AppDbContext db) => new(new ChatRepository(db), new GroupReadOnlyQueries(db), notifier);
            await using (var db = new AppDbContext(options))
            {
                await Assert.ThrowsAsync<ForbiddenException>(() => Service(db).ListMessagesAsync(group.GroupId, pending.UserId, 20, 0, default));
                Assert.Empty(await fixture.ChatSessions.ToListAsync());
                Assert.Empty(await Service(db).ListMessagesAsync(group.GroupId, leader.UserId, 20, 0, default));
            }
            var session = await fixture.ChatSessions.AsNoTracking().SingleAsync();
            Assert.Equal(3, session.Members);
            var previous = new DateTime(2020, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            await fixture.ChatSessions.ExecuteUpdateAsync(set => set.SetProperty(s => s.UpdatedAt, previous));

            await using (var db = new AppDbContext(options))
            {
                commands.Clear();
                await Service(db).ListMessagesAsync(group.GroupId, leader.UserId, 20, 0, default);
                var updates = commands.Count(c => c.Contains("UPDATE [teammy].[chat_sessions]"));
                output.WriteLine($"Existing chat, leader reading: {commands.Count} SQL commands, {updates} session updates.");
                Assert.Equal(0, updates);
            }
            await using (var db = new AppDbContext(options))
                await Service(db).ListMessagesAsync(group.GroupId, otherMentor.UserId, 20, 0, default);
            Assert.Equal(previous, (await fixture.ChatSessions.AsNoTracking().SingleAsync()).UpdatedAt);

            await using (var db = new AppDbContext(options))
            {
                var message = await Service(db).SendMessageAsync(group.GroupId, member.UserId,
                    new SendChatMessageRequest { Content = "DB10", Type = "text" }, default);
                Assert.Equal("DB10", message.Content);
            }
            Assert.True((await fixture.ChatSessions.AsNoTracking().SingleAsync()).UpdatedAt > previous);
            Assert.Equal(1, notifier.Sent);
        }
        finally
        {
            await fixture.Database.EnsureDeletedAsync();
        }
    }

    private static User NewUser(string label) => new() { Email = $"{label}@example.invalid", DisplayName = label };

    private sealed class Notifier : IGroupChatNotifier
    {
        public int Sent { get; private set; }
        public Task NotifyMessageAsync(Guid groupId, ChatMessageDto message, CancellationToken ct)
        {
            Sent++;
            return Task.CompletedTask;
        }
        public Task NotifySessionAsync(Guid sessionId, ChatMessageDto message, CancellationToken ct) => throw new NotSupportedException();
        public Task NotifyMessageUpdatedAsync(Guid? groupId, Guid sessionId, ChatMessageDto message, CancellationToken ct) => throw new NotSupportedException();
    }
}
