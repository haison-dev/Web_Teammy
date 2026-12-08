using Microsoft.Data.SqlClient;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Logging.Abstractions;
using Teammy.Api.Common;
using Teammy.Application.Common.Exceptions;
using Teammy.Infrastructure.Persistence;
using Teammy.Infrastructure.Persistence.Repositories;

namespace Teammy.Tests.Groups;

public sealed class GroupMemberMajorTests
{
    private const string Previous = "20261208135740_AlignSemesterPolicyGroupSize";
    private const string Current = "20261208141306_EnforceActiveGroupMemberMajors";
    private static readonly Guid A = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid B = Guid.Parse("22222222-2222-2222-2222-222222222222");

    private static async Task<Guid> Semester(AppDbContext db, bool active)
    {
        var id = Guid.NewGuid();
        var season = active ? "FALL" : "SPRING";
        await db.Database.ExecuteSqlInterpolatedAsync($"INSERT teammy.semesters(semester_id,season,year,is_active) VALUES({id},{season},2040,{active})");
        return id;
    }

    private static async Task<Guid> Group(AppDbContext db, Guid semester, Guid? major)
    {
        var id = Guid.NewGuid();
        await db.Database.ExecuteSqlInterpolatedAsync($"INSERT teammy.groups(group_id,semester_id,major_id,name,max_members) VALUES({id},{semester},{major},{id.ToString()},6)");
        return id;
    }

    private static async Task<Guid> Student(AppDbContext db, Guid? major)
    {
        var id = Guid.NewGuid();
        await db.Database.ExecuteSqlInterpolatedAsync($"INSERT teammy.users(user_id,email,display_name,major_id) VALUES({id},{id + "@example.invalid"},'DB11',{major})");
        return id;
    }

    private static Task Join(AppDbContext db, Guid semester, Guid group, Guid user, string status = "member")
        => db.Database.ExecuteSqlInterpolatedAsync($"INSERT teammy.group_members(semester_id,group_id,user_id,status) VALUES({semester},{group},{user},{status})");
    private static Task ChangeMajor(AppDbContext db, Guid user, Guid? major)
        => db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.users SET major_id={major} WHERE user_id={user}");
    private static Task SetStatus(AppDbContext db, Guid user, string status)
        => db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.group_members SET status={status} WHERE user_id={user}");
    private static async Task Conflict(Func<Task> action)
        => Assert.Equal(51011, (await Assert.ThrowsAsync<SqlException>(action)).Number);
    private static Task<Guid?> GroupMajor(AppDbContext db, Guid id)
        => db.Groups.Where(g => g.GroupId == id).Select(g => g.MajorId).SingleAsync();
    private static async Task AssertHttpConflict(Exception error)
    {
        var context = new DefaultHttpContext();
        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance, new RuntimeApiErrors());
        await handler.TryHandleAsync(context, error, default);
        Assert.Equal(409, context.Response.StatusCode);
    }

    [LocalDbFact]
    public async Task Membership_parent_updates_and_semester_activation_respect_the_active_scope()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB11Scope");
        try
        {
            await db.Database.MigrateAsync();
            var semester = await Semester(db, true);
            var group = await Group(db, semester, A);
            var other = await Group(db, semester, B);
            var unassigned = await Group(db, semester, null);
            await Join(db, semester, unassigned, await Student(db, B), "leader");
            Assert.Equal(B, await GroupMajor(db, unassigned));
            var leader = await Student(db, A);
            var pending = await Student(db, null);
            await Join(db, semester, group, leader, "leader");
            await Conflict(() => Join(db, semester, group, pending));
            await Join(db, semester, group, pending, "pending");
            await Conflict(() => SetStatus(db, pending, "member"));
            await Conflict(() => ChangeMajor(db, leader, B));
            await Conflict(() => ChangeMajor(db, leader, null));
            await Conflict(() => db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.groups SET major_id={B} WHERE group_id={group}"));
            await Conflict(() => db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.group_members SET group_id={other} WHERE user_id={leader}"));
            await ChangeMajor(db, pending, A);
            await SetStatus(db, pending, "member");
            await SetStatus(db, pending, "left");
            await ChangeMajor(db, pending, B);
            await Conflict(() => SetStatus(db, pending, "member"));
            await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.groups SET status='closed' WHERE group_id={group}");
            await ChangeMajor(db, leader, B);
            await Conflict(() => db.Database.ExecuteSqlInterpolatedAsync($"UPDATE teammy.groups SET status='active' WHERE group_id={group}"));
            var history = await Semester(db, false);
            var move = await Assert.ThrowsAsync<SqlException>(() => db.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE teammy.groups SET semester_id={history} WHERE group_id={group}"));
            Assert.Equal(51001, move.Number);
            var oldGroup = await Group(db, history, A);
            await Join(db, history, oldGroup, leader);
            await ChangeMajor(db, leader, null);
            var activationError = await Assert.ThrowsAsync<SqlException>(() => new SemesterRepository(db).ActivateAsync(history, default));
            Assert.Equal(51011, activationError.Number);
            await AssertHttpConflict(activationError);
            Assert.Equal(semester, await db.Semesters.Where(s => s.IsActive).Select(s => s.SemesterId).SingleAsync());
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }

    [LocalDbFact]
    public async Task Legacy_rows_are_preserved_and_merge_rolls_back_or_infers_the_common_major()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB11Merge");
        try
        {
            var migrator = db.GetService<IMigrator>();
            await migrator.MigrateAsync(Previous);
            var semester = await Semester(db, true);
            var source = await Group(db, semester, A);
            var target = await Group(db, semester, null);
            var leader = await Student(db, A);
            var member = await Student(db, A);
            var existing = await Student(db, null);
            await Join(db, semester, source, leader, "leader");
            await Join(db, semester, source, member);
            await Join(db, semester, target, existing);
            await migrator.MigrateAsync(Current);
            Assert.Null(await GroupMajor(db, target));
            Assert.Equal(1, await db.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM teammy.v_active_group_member_majors WHERE student_major IS NULL OR group_major IS NULL OR group_major <> student_major").SingleAsync());
            var repo = new GroupInterventionRepository(db);
            var mergeError = await Assert.ThrowsAsync<ConflictException>(() => repo.MergeAsync(source, target, default));
            await AssertHttpConflict(mergeError);
            db.ChangeTracker.Clear();
            Assert.Null(await GroupMajor(db, target));
            Assert.Equal(2, await db.GroupMembers.CountAsync(m => m.GroupId == source));
            Assert.Equal("recruiting", await db.Groups.Where(g => g.GroupId == source).Select(g => g.Status).SingleAsync());
            await SetStatus(db, existing, "left");

            var mixed = await Student(db, B);
            var single = await Student(db, A);
            await Conflict(() => db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT teammy.group_members(semester_id,group_id,user_id,status)
                VALUES({semester},{target},{single},'member'),({semester},{target},{mixed},'member')
                """));
            Assert.Null(await GroupMajor(db, target));
            await repo.MergeAsync(source, target, default);
            Assert.Equal(A, await GroupMajor(db, target));
            Assert.Equal(2, await db.GroupMembers.CountAsync(m => m.GroupId == target && m.Status == "member"));
            await migrator.MigrateAsync(Previous);
            await Join(db, semester, target, existing, "pending");
            await migrator.MigrateAsync(Current);
            Assert.Equal(A, await GroupMajor(db, target));
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }

    [LocalDbFact]
    public async Task Concurrent_join_and_major_correction_respect_the_committed_write()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB11Race");
        try
        {
            await db.Database.MigrateAsync();
            var semester = await Semester(db, true);
            var group = await Group(db, semester, A);
            var user = await Student(db, A);
            await using var other = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
                .UseSqlServer(db.Database.GetConnectionString()).Options);
            await other.Database.OpenConnectionAsync();
            await using var tx = await db.Database.BeginTransactionAsync();
            await ChangeMajor(db, user, B);
            var join = Join(other, semester, group, user);
            await tx.CommitAsync();
            await Conflict(() => join);
            Assert.Empty(await db.GroupMembers.ToListAsync());
            await ChangeMajor(db, user, A);
            await using var membershipTx = await db.Database.BeginTransactionAsync();
            await Join(db, semester, group, user);
            var correction = ChangeMajor(other, user, B);
            await membershipTx.CommitAsync();
            await Conflict(() => correction);
            Assert.Equal(A, await db.Users.Where(u => u.UserId == user).Select(u => u.MajorId).SingleAsync());
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }
}
