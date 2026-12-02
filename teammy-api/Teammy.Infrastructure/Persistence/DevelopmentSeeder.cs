using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Teammy.Application.Auth.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence;

/// <summary>
/// Dữ liệu cho môi trường phát triển: một học kỳ đang hoạt động kèm quy định, và các tài khoản
/// khai báo ở "Seed:Accounts". Chỉ thêm phần còn thiếu; không sửa dữ liệu và mật khẩu đã có.
/// Cấu trúc bảng do migration của EF Core tạo ra.
/// </summary>
public sealed class DevelopmentSeeder(
    AppDbContext db,
    IConfiguration configuration,
    IPasswordService passwords,
    ILogger<DevelopmentSeeder> logger)
{
    private sealed class SeedAccount
    {
        public string Email { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    public async Task SeedAsync(CancellationToken ct = default)
    {
        var accounts = configuration.GetSection("Seed:Accounts").Get<List<SeedAccount>>();
        if (accounts is null || accounts.Count == 0)
            return;

        if ((await db.Database.GetPendingMigrationsAsync(ct)).Any())
        {
            logger.LogWarning("Bỏ qua bước tạo dữ liệu mẫu vì database chưa cập nhật. Hãy chạy 'dotnet ef database update' trước.");
            return;
        }

        var semester = await EnsureActiveSemesterAsync(ct);
        foreach (var account in accounts)
            await EnsureAccountAsync(account, semester.SemesterId, ct);

        await db.SaveChangesAsync(ct);
    }

    private async Task<Semester> EnsureActiveSemesterAsync(CancellationToken ct)
    {
        var active = await db.Semesters.FirstOrDefaultAsync(s => s.IsActive, ct);
        if (active is not null)
            return active;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var (season, firstMonth) = today.Month switch
        {
            <= 4 => ("SPRING", 1),
            <= 8 => ("SUMMER", 5),
            _ => ("FALL", 9)
        };
        var start = new DateOnly(today.Year, firstMonth, 1);

        active = await db.Semesters.FirstOrDefaultAsync(s => s.Season == season && s.Year == today.Year, ct);
        if (active is null)
        {
            active = new Semester
            {
                SemesterId = Guid.NewGuid(),
                Season = season,
                Year = today.Year,
                StartDate = start,
                EndDate = start.AddMonths(4).AddDays(-1)
            };
            db.Semesters.Add(active);
        }
        active.IsActive = true;

        if (!await db.SemesterPolicies.AnyAsync(p => p.SemesterId == active.SemesterId, ct))
        {
            // Mở các mốc đăng ký quanh ngày hôm nay để thử được mọi luồng khi chạy local.
            db.SemesterPolicies.Add(new SemesterPolicy
            {
                SemesterId = active.SemesterId,
                TeamSelfSelectStart = today.AddDays(-21),
                TeamSelfSelectEnd = today.AddDays(45),
                TeamSuggestStart = today.AddDays(-7),
                TopicSelfSelectStart = today.AddDays(-14),
                TopicSelfSelectEnd = today.AddDays(60),
                TopicSuggestStart = today.AddDays(-7),
                DesiredGroupSizeMin = 4,
                DesiredGroupSizeMax = 6
            });
        }

        await db.SaveChangesAsync(ct);
        return active;
    }

    private async Task EnsureAccountAsync(SeedAccount account, Guid semesterId, CancellationToken ct)
    {
        var email = account.Email.Trim();
        if (email.Length == 0 || await db.Users.AnyAsync(u => u.Email == email, ct))
            return;

        PasswordPolicy.EnsureValid(account.Password);

        var roleName = account.Role.Trim().ToLowerInvariant();
        var role = await db.Roles.FirstOrDefaultAsync(r => r.Name == roleName, ct)
            ?? throw new InvalidOperationException($"Tài khoản mẫu '{email}' có vai trò không tồn tại '{account.Role}'.");

        var isStudent = roleName == "student";
        var entity = new User
        {
            UserId = Guid.NewGuid(),
            Email = email,
            EmailVerified = true,
            DisplayName = account.DisplayName,
            PasswordHash = passwords.Hash(account.Password),
            MajorId = isStudent
                ? await db.Majors.OrderBy(m => m.MajorName == "Software Engineering" ? 0 : 1)
                    .Select(m => (Guid?)m.MajorId)
                    .FirstOrDefaultAsync(ct)
                : null,
            SkillsCompleted = !isStudent,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        db.Users.Add(entity);
        db.UserRoles.Add(new UserRole { UserRoleId = Guid.NewGuid(), UserId = entity.UserId, RoleId = role.RoleId });

        if (isStudent)
        {
            db.StudentSemesters.Add(new StudentSemester
            {
                UserId = entity.UserId,
                SemesterId = semesterId,
                IsCurrent = true,
                CreatedAt = DateTime.UtcNow
            });
        }

        logger.LogInformation("Đã tạo tài khoản mẫu {Email} ({Role}).", email, roleName);
    }
}
