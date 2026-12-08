using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Posts.Dtos;
using Teammy.Infrastructure.Persistence;
using Teammy.Infrastructure.Persistence.Repositories;

namespace Teammy.Tests.Posts;

public sealed class ForumDatabaseTests
{
    private const string Previous = "20261208141306_EnforceActiveGroupMemberMajors";
    private const string Current = "20261208143025_PreserveModerationHistoryAndOptimizeForumReads";

    private static async Task<Guid> AddUser(AppDbContext db)
    {
        var id = Guid.NewGuid();
        await db.Database.ExecuteSqlInterpolatedAsync($"INSERT teammy.users(user_id,email,display_name) VALUES({id},{id + "@example.invalid"},'fixture')");
        return id;
    }

    [LocalDbFact]
    public async Task Migration_protects_moderation_history_and_clears_only_deleted_post_snapshots()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB12");
        try
        {
            var migrations = db.GetService<IMigrator>();
            await migrations.MigrateAsync(Previous);
            var reporter = await AddUser(db);
            var missing = Guid.NewGuid();
            var report = Guid.NewGuid();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT teammy.user_reports(report_id,reporter_id,target_type,target_id,resolved_by,content_snapshot)
                VALUES({report},{reporter},'post',NEWID(),{missing},'old')
                """);
            var error = await Assert.ThrowsAsync<SqlException>(() => migrations.MigrateAsync(Current));
            Assert.Equal(51012, error.Number);
            Assert.DoesNotContain(Current, await db.Database.GetAppliedMigrationsAsync());
            await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.user_reports SET resolved_by=NULL WHERE report_id={report}");
            await migrations.MigrateAsync(Current);
            Assert.Null(await db.UserReports.Where(r => r.ReportId == report).Select(r => r.ContentSnapshot).SingleAsync());

            var semester = Guid.NewGuid();
            var post = Guid.NewGuid();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT teammy.semesters(semester_id,season,year) VALUES({semester},'FALL',2040);
                INSERT teammy.recruitment_posts(post_id,semester_id,user_id,post_type,title) VALUES({post},{semester},{reporter},'individual','fixture');
                UPDATE teammy.user_reports SET target_id={post},content_snapshot='visible' WHERE report_id={report};
                """);
            Task<string?> Snapshot() => db.UserReports.Where(r => r.ReportId == report).Select(r => r.ContentSnapshot).SingleAsync();
            Assert.Equal("visible", await Snapshot());
            await new ForumModerationRepository(db, new GroupRepository(db), new GroupInterventionRepository(db))
                .RemovePostAsync(post, default);
            Assert.Null(await Snapshot());
            await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.recruitment_posts SET status='closed' WHERE post_id={post}");
            await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.user_reports SET content_snapshot='again' WHERE report_id={report}");
            await new RecruitmentPostRepository(db).DeletePostAsync(post, default);
            Assert.Null(await Snapshot());
            await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.user_reports SET content_snapshot='late' WHERE report_id={report}");
            Assert.Null(await Snapshot());

            var target = await AddUser(db);
            var resolver = await AddUser(db);
            var termCreator = await AddUser(db);
            var sanctionCreator = await AddUser(db);
            var revoker = await AddUser(db);
            var userTarget = await AddUser(db);
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                UPDATE teammy.user_reports SET resolved_by={resolver},target_user_id={target} WHERE report_id={report};
                INSERT teammy.user_reports(reporter_id,target_type,target_id,content_snapshot) VALUES({reporter},'user',{userTarget},'keep');
                INSERT teammy.banned_terms(id,term,language,severity,is_active,created_by,created_at)
                    VALUES(NEWID(),'fixture','vi','low',1,{termCreator},SYSUTCDATETIME());
                INSERT teammy.user_sanctions(id,user_id,type,reason,report_id,starts_at,created_by,revoked_by)
                    VALUES(NEWID(),{reporter},'warning','fixture',{report},SYSUTCDATETIME(),{sanctionCreator},{revoker});
                """);
            foreach (var id in new[] { target, resolver, termCreator, sanctionCreator, revoker, userTarget })
            {
                await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.users SET is_active=0 WHERE user_id={id}");
                Assert.Equal(547, (await Assert.ThrowsAsync<SqlException>(() =>
                    db.Database.ExecuteSqlInterpolatedAsync($"DELETE teammy.users WHERE user_id={id}"))).Number);
            }
            Assert.Equal("keep", await db.UserReports.Where(r => r.TargetId == userTarget).Select(r => r.ContentSnapshot).SingleAsync());
            await migrations.MigrateAsync(Previous);
            Assert.Null(await Snapshot());
            await migrations.MigrateAsync(Current);
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }

    [LocalDbFact]
    public async Task Read_status_matches_worker_at_deadlines_and_keeps_pending_applications_until_term_expires()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB15");
        try
        {
            await db.Database.MigrateAsync();
            var user = await AddUser(db);
            var semester = Guid.NewGuid();
            var group = Guid.NewGuid();
            var post = Guid.NewGuid();
            var app = Guid.NewGuid();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT teammy.semesters(semester_id,season,year) VALUES({semester},'FALL',2040);
                INSERT teammy.groups(group_id,semester_id,name,max_members) VALUES({group},{semester},'fixture',5);
                INSERT teammy.recruitment_posts(post_id,semester_id,group_id,post_type,title,status,application_deadline)
                    VALUES({post},{semester},{group},'group_hiring','fixture','open',DATEADD(day,-1,SYSUTCDATETIME()));
                INSERT teammy.candidates(candidate_id,post_id,applicant_user_id,applied_by_user_id,status)
                    VALUES({app},{post},{user},{user},'pending');
                """);
            var queries = new RecruitmentPostReadOnlyQueries(db);
            var writes = new RecruitmentPostRepository(db);
            var read = await queries.GetAsync(post, default, user, default);
            Assert.Equal("expired", read!.Status);
            Assert.Equal("pending", read.MyApplicationStatus);
            Assert.Single(await queries.ListAsync(null, null, "expired", default, user, default));
            Assert.Empty(await queries.ListAsync(null, null, "open", default, user, default));
            Assert.Equal("open", await db.RecruitmentPosts.Select(p => p.Status).SingleAsync());
            await writes.ExpireOpenPostsAsync(DateTime.UtcNow, default);
            Assert.Equal("pending", await db.Candidates.Select(c => c.Status).SingleAsync());
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT teammy.semester_policy(semester_id,team_self_select_start,team_self_select_end,team_suggest_start,
                    topic_self_select_start,topic_self_select_end,topic_suggest_start)
                VALUES({semester},'20000101','20000102','20000103','20000104','20000105','20000106')
                """);
            Assert.Equal("expired", (await queries.ListApplicationsAsync(post, default)).Single().Status);
            await Assert.ThrowsAsync<ConflictException>(() => writes.UpdateApplicationStatusAsync(app, "accepted", default));
            await writes.ExpireOpenPostsAsync(DateTime.UtcNow, default);
            var updated = await db.Candidates.Select(c => c.UpdatedAt).SingleAsync();
            await writes.ExpireOpenPostsAsync(DateTime.UtcNow, default);
            Assert.Equal(updated, await db.Candidates.Select(c => c.UpdatedAt).SingleAsync());
            Assert.Equal("expired", await db.Candidates.Select(c => c.Status).SingleAsync());
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }
}
