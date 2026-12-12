using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Teammy.Application;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Auth.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Services;
using Teammy.Infrastructure;
using Teammy.Infrastructure.Persistence.Models;
using Teammy.Infrastructure.Persistence.Repositories;

namespace Teammy.Tests.Semesters;

public sealed class SemesterStudentMajorTests
{
    [LocalDbFact]
    public async Task Import_requires_a_catalog_major_for_new_students_and_preserves_existing_majors()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB11Import");
        try
        {
            await db.Database.MigrateAsync();
            var semester = new Semester { Season = "FALL", Year = 2040 };
            var actor = new User { Email = "actor@example.invalid", DisplayName = "DB11" };
            db.AddRange(semester, actor);
            await db.SaveChangesAsync();
            var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
                { ["ConnectionStrings:Default"] = db.Database.GetConnectionString() }).Build();
            var services = new ServiceCollection();
            services.AddLogging();
            services.AddMemoryCache();
            services.AddApplication();
            services.AddInfrastructure(config);
            services.AddSingleton(Microsoft.Extensions.Options.Options.Create(new TemporaryPasswordOptions()));
            services.AddSingleton<IAccountSessionNotifier, Notifications>();
            services.AddSingleton<IActivityLogNotifier, Notifications>();
            await using var provider = services.BuildServiceProvider();
            string[] headers = ["Email", "DisplayName", "StudentCode", "MajorName"];
            async Task Import(params string[][] rows)
            {
                await using var scope = provider.CreateAsyncScope();
                var sheets = scope.ServiceProvider.GetRequiredService<ISpreadsheetService>();
                using var file = new MemoryStream(sheets.CreateSheet("DB11", headers, rows));
                await scope.ServiceProvider.GetRequiredService<ISemesterStudentService>()
                    .ImportAsync(semester.SemesterId, file, actor.UserId, default);
            }

            string[] valid = ["a@example.invalid", "DB11 A", "DB11A", "Software Engineering"];
            foreach (var invalid in new[] { "", "Unknown DB11" })
            {
                await Assert.ThrowsAsync<BadRequestException>(() => Import(valid, ["b@example.invalid", "DB11 B", "DB11B", invalid]));
                Assert.Equal(1, await db.Users.CountAsync());
                Assert.Empty(await db.StudentSemesters.ToListAsync());
            }
            await Import(valid);
            var student = await db.Users.AsNoTracking().SingleAsync(u => u.StudentCode == "DB11A");
            Assert.Equal(Guid.Parse("11111111-1111-1111-1111-111111111111"), student.MajorId);
            await Import(["a@example.invalid", "DB11 A", "DB11A", ""]);
            await new UserWriteRepository(db).UpdateProfileAsync(student.UserId, "Edited", null, null,
                null, null, false, null, default);
            Assert.Equal(student.MajorId, await db.Users.Where(u => u.UserId == student.UserId).Select(u => u.MajorId).SingleAsync());
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }

    private sealed class Notifications : IAccountSessionNotifier, IActivityLogNotifier
    {
        public void Disconnect(Guid userId) { }
        public Task NotifyAsync(ActivityLogDto dto, CancellationToken ct) => Task.CompletedTask;
        public Task NotifyUsersAsync(IReadOnlyCollection<Guid> users, ActivityLogDto dto, CancellationToken ct) => Task.CompletedTask;
    }
}
