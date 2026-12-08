using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Exceptions;
using Teammy.Infrastructure.Persistence.Repositories;

namespace Teammy.Tests.Kanban;

public sealed class BacklogTaskLinkTests
{
    [LocalDbFact]
    public async Task Unlink_preserves_completed_task_and_rejects_a_stale_link()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB07");
        try
        {
            await db.Database.MigrateAsync();
            var group = Guid.NewGuid();
            var user = Guid.NewGuid();
            var item = Guid.NewGuid();
            var taskId = Guid.NewGuid();
            var column = Guid.NewGuid();
            var completed = new DateTime(2025, 1, 1);
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                DECLARE @sem uniqueidentifier=NEWID(), @board uniqueidentifier=NEWID();
                INSERT teammy.semesters(semester_id, season, year) VALUES(@sem, 'FALL', 2040);
                INSERT teammy.groups(group_id, semester_id, name, max_members) VALUES({group}, @sem, 'Fixture', 5);
                INSERT teammy.users(user_id, email, display_name) VALUES({user}, 'user@example.invalid', 'Fixture');
                INSERT teammy.boards(board_id, group_id) VALUES(@board, {group});
                INSERT teammy.columns(column_id, board_id, column_name, position, is_done) VALUES({column}, @board, 'Done', 1, 1);
                INSERT teammy.backlog_items(backlog_item_id, group_id, title, created_by) VALUES({item}, {group}, 'Backlog', {user});
                INSERT teammy.tasks(task_id, group_id, column_id, title, sort_order, completed_at, backlog_item_id)
                    VALUES({taskId}, {group}, {column}, 'Task', 250, {completed}, {item});
                """);
            var repo = new KanbanRepository(db);
            await Assert.ThrowsAsync<ConflictException>(() => repo.UnlinkBacklogAsync(group, taskId, Guid.NewGuid(), default));
            Assert.Equal(item, await db.Tasks.Select(t => t.BacklogItemId).SingleAsync());
            await repo.UnlinkBacklogAsync(group, taskId, item, default);
            await repo.UnlinkBacklogAsync(group, taskId, item, default);
            var task = await db.Tasks.AsNoTracking().SingleAsync();
            Assert.Null(task.BacklogItemId);
            Assert.Equal(column, task.ColumnId);
            Assert.Equal(completed, task.CompletedAt);
            Assert.Equal(250m, task.SortOrder);
            Assert.Equal("completed", await db.BacklogItems.Select(b => b.Status).SingleAsync());
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }
}
