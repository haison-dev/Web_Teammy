using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Semesters.Dtos;
using Teammy.Application.Semesters.Services;
using Teammy.Infrastructure.Persistence;
using Teammy.Infrastructure.Persistence.Repositories;

namespace Teammy.Tests.Semesters;

public sealed class SemesterPolicyGroupSizeTests
{
    private const string Previous = "20261208132454_RestrictNonemptyColumnDeletion";
    private const string Db09 = "20261208135740_AlignSemesterPolicyGroupSize";

    private static async Task<Guid> AddSemester(AppDbContext db, string season)
    {
        var id = Guid.NewGuid();
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT teammy.semesters (semester_id, season, year, start_date, end_date)
            VALUES ({id}, {season}, 2040, '20400901', '20401201')
            """);
        return id;
    }

    private static Task InsertPolicyWithDefaults(AppDbContext db, Guid id)
        => db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT teammy.semester_policy (semester_id, team_self_select_start, team_self_select_end,
                team_suggest_start, topic_self_select_start, topic_self_select_end, topic_suggest_start)
            VALUES ({id}, '20400801', '20400802', '20400803', '20400804', '20400805', '20400806')
            """);

    private static Task SetRange(AppDbContext db, Guid id, int min, int max)
        => db.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE teammy.semester_policy SET desired_group_size_min = {min}, desired_group_size_max = {max}
            WHERE semester_id = {id}
            """);

    private static async Task<(int, int)> ReadRange(AppDbContext db, Guid id)
    {
        var policy = await db.SemesterPolicies.AsNoTracking().SingleAsync(p => p.SemesterId == id);
        return (policy.DesiredGroupSizeMin, policy.DesiredGroupSizeMax);
    }

    [LocalDbFact]
    public async Task Migration_preserves_saved_ranges_and_blocks_incompatible_upgrade_and_rollback()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB09");
        var migrations = db.GetService<IMigrator>();
        try
        {
            await migrations.MigrateAsync(Previous);
            var first = await AddSemester(db, "SPRING");
            var second = await AddSemester(db, "SUMMER");
            await InsertPolicyWithDefaults(db, first);
            await InsertPolicyWithDefaults(db, second);
            Assert.Equal((4, 6), await ReadRange(db, first));

            await SetRange(db, second, 5, 3);
            Assert.Equal(51009, (await Assert.ThrowsAsync<SqlException>(() => migrations.MigrateAsync(Db09))).Number);
            Assert.DoesNotContain(Db09, await db.Database.GetAppliedMigrationsAsync());
            Assert.Equal((5, 3), await ReadRange(db, second));

            await SetRange(db, second, 2, 8);
            await migrations.MigrateAsync(Db09);
            Assert.Equal((4, 6), await ReadRange(db, first));
            Assert.Equal((2, 8), await ReadRange(db, second));
            var third = await AddSemester(db, "FALL");
            await InsertPolicyWithDefaults(db, third);
            Assert.Equal((3, 5), await ReadRange(db, third));

            await SetRange(db, third, 1, 1);
            foreach (var (min, max) in new[] { (5, 3), (0, 5), (1, 0) })
            {
                var error = await Assert.ThrowsAsync<SqlException>(() => SetRange(db, third, min, max));
                Assert.Equal(547, error.Number);
                Assert.Contains("ck_semester_policy_size", error.Message);
                Assert.Equal((1, 1), await ReadRange(db, third));
            }
            Assert.Equal(51009, (await Assert.ThrowsAsync<SqlException>(() => migrations.MigrateAsync(Previous))).Number);
            Assert.Contains(Db09, await db.Database.GetAppliedMigrationsAsync());
            Assert.Equal((1, 1), await ReadRange(db, third));

            await SetRange(db, third, 1, 2);
            await migrations.MigrateAsync(Previous);
            Assert.DoesNotContain(Db09, await db.Database.GetAppliedMigrationsAsync());
            Assert.Equal((1, 2), await ReadRange(db, third));
            Assert.Equal(547, (await Assert.ThrowsAsync<SqlException>(() => SetRange(db, third, 1, 1))).Number);
            await db.Database.ExecuteSqlInterpolatedAsync($"DELETE teammy.semester_policy WHERE semester_id = {third}");
            await InsertPolicyWithDefaults(db, third);
            Assert.Equal((4, 6), await ReadRange(db, third));
        }
        finally
        {
            await db.Database.EnsureDeletedAsync();
        }
    }

    [LocalDbFact]
    public async Task Policy_edits_apply_only_to_the_selected_semester_and_invalid_edits_preserve_it()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB09");
        try
        {
            await db.GetService<IMigrator>().MigrateAsync(Db09);
            var first = await AddSemester(db, "SPRING");
            var second = await AddSemester(db, "FALL");
            var groups = new GroupReadOnlyQueries(db);
            Assert.Equal((3, 5), await groups.GetGroupSizePolicyAsync(first, default));
            var service = new SemesterService(new SemesterRepository(db), new SemesterReadOnlyQueries(db), new UnitOfWork(db));
            var start = new DateOnly(2040, 8, 1);
            var request = new SemesterPolicyUpsertRequest(start, start.AddDays(1), start.AddDays(2),
                start.AddDays(3), start.AddDays(4), start.AddDays(5), 3, 5);
            await service.UpsertPolicyAsync(first, request, default);
            await service.UpsertPolicyAsync(second, request with { DesiredGroupSizeMin = 2, DesiredGroupSizeMax = 7 }, default);
            await service.UpsertPolicyAsync(first, request with { DesiredGroupSizeMin = 1, DesiredGroupSizeMax = 1 }, default);
            foreach (var (min, max) in new[] { (0, 5), (5, 3) })
                await Assert.ThrowsAsync<BadRequestException>(() => service.UpsertPolicyAsync(first,
                    request with { DesiredGroupSizeMin = min, DesiredGroupSizeMax = max }, default));
            Assert.Equal((1, 1), await groups.GetGroupSizePolicyAsync(first, default));
            Assert.Equal((2, 7), await ReadRange(db, second));
        }
        finally
        {
            await db.Database.EnsureDeletedAsync();
        }
    }
}
