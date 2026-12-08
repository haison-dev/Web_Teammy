using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Schedule.Services;
using Teammy.Infrastructure.Excel;
using Teammy.Infrastructure.Persistence;
using Teammy.Infrastructure.Persistence.Repositories;

namespace Teammy.Tests.Schedule;

public sealed class ScheduleImportDatabaseTests
{
    [LocalDbFact]
    public async Task Conflicts_inside_the_file_rollback_every_row_including_date_only_defenses()
    {
        await using var db = LocalDbTestDatabase.CreateContext("DB16");
        try
        {
            await db.Database.MigrateAsync();
            var semester = Guid.NewGuid();
            var review = Guid.NewGuid();
            var defense = Guid.NewGuid();
            var lecturer = Guid.NewGuid();
            var day = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(10);
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT teammy.semesters(semester_id,season,year,start_date,end_date) VALUES({semester},'FALL',{day.Year},{day},{day.AddDays(10)});
                INSERT teammy.groups(semester_id,name,max_members) VALUES({semester},'A',5),({semester},'B',5);
                INSERT teammy.users(user_id,email,display_name,is_active) VALUES({lecturer},'mentor@example.invalid','Fixture',1);
                INSERT teammy.user_roles(user_id,role_id) SELECT {lecturer},role_id FROM teammy.roles WHERE name='mentor';
                INSERT teammy.schedule_milestones(milestone_id,semester_id,name,kind,sort_order,start_date,end_date)
                    VALUES({review},{semester},'Review','review',1,{day},{day.AddDays(10)}),({defense},{semester},'Defense','defense',2,{day},{day.AddDays(10)});
                """);
            var sheets = new SpreadsheetService();
            foreach (var isDefense in new[] { false, true })
            {
                var service = new ScheduleService(new ScheduleQueries(db), new ScheduleRepository(db), new SemesterReadOnlyQueries(db),
                    new SemesterRepository(db), new GroupReadOnlyQueries(db), new GroupAccessQueries(db), new MentorQueries(db),
                    sheets, new UnitOfWork(db), null!, NullLogger<ScheduleService>.Instance);
                string[] first = ["A", day.ToString("yyyy-MM-dd"), isDefense ? "" : "08:00", isDefense ? "" : "09:00", "R1",
                    isDefense ? "" : "MENTOR@example.invalid", ""];
                string[] second = [.. first];
                if (isDefense) second[1] = day.AddDays(1).ToString("yyyy-MM-dd");
                else { second[0] = "B"; second[4] = "R2"; }
                using var file = new MemoryStream(sheets.CreateSheet("Schedule",
                    ["GroupName", "Date", "StartTime", "EndTime", "Room", "LecturerEmails", "Note"], [first, second]));
                var error = await Assert.ThrowsAsync<BadRequestException>(() => service.ImportSessionsAsync(
                    isDefense ? defense : review, lecturer, file, default));
                Assert.Contains("Dòng 3", error.Message);
                Assert.Contains(isDefense ? "đã có buổi bảo vệ" : "giảng viên đã ở buổi review", error.Message);
                Assert.Empty(await db.ScheduleSessions.AsNoTracking().ToListAsync());
                db.ChangeTracker.Clear();
            }
        }
        finally { await db.Database.EnsureDeletedAsync(); }
    }
}
