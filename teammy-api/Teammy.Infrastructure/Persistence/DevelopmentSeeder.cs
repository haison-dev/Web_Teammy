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
            await EnsureAccountAsync(account, semester.semester_id, ct);

        await db.SaveChangesAsync(ct);
    }

    private async Task<semester> EnsureActiveSemesterAsync(CancellationToken ct)
    {
        var active = await db.semesters.FirstOrDefaultAsync(s => s.is_active, ct);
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

        active = await db.semesters.FirstOrDefaultAsync(s => s.season == season && s.year == today.Year, ct);
        if (active is null)
        {
            active = new semester
            {
                semester_id = Guid.NewGuid(),
                season = season,
                year = today.Year,
                start_date = start,
                end_date = start.AddMonths(4).AddDays(-1)
            };
            db.semesters.Add(active);
        }
        active.is_active = true;

        if (!await db.semester_policies.AnyAsync(p => p.semester_id == active.semester_id, ct))
        {
            // Mở các mốc đăng ký quanh ngày hôm nay để thử được mọi luồng khi chạy local.
            db.semester_policies.Add(new semester_policy
            {
                semester_id = active.semester_id,
                team_self_select_start = today.AddDays(-21),
                team_self_select_end = today.AddDays(45),
                team_suggest_start = today.AddDays(-7),
                topic_self_select_start = today.AddDays(-14),
                topic_self_select_end = today.AddDays(60),
                topic_suggest_start = today.AddDays(-7),
                desired_group_size_min = 4,
                desired_group_size_max = 6
            });
        }

        await db.SaveChangesAsync(ct);
        return active;
    }

    private async Task EnsureAccountAsync(SeedAccount account, Guid semesterId, CancellationToken ct)
    {
        var email = account.Email.Trim();
        if (email.Length == 0 || await db.users.AnyAsync(u => u.email == email, ct))
            return;

        PasswordPolicy.EnsureValid(account.Password);

        var roleName = account.Role.Trim().ToLowerInvariant();
        var role = await db.roles.FirstOrDefaultAsync(r => r.name == roleName, ct)
            ?? throw new InvalidOperationException($"Tài khoản mẫu '{email}' có vai trò không tồn tại '{account.Role}'.");

        var isStudent = roleName == "student";
        var entity = new user
        {
            user_id = Guid.NewGuid(),
            email = email,
            email_verified = true,
            display_name = account.DisplayName,
            password_hash = passwords.Hash(account.Password),
            major_id = isStudent
                ? await db.majors.OrderBy(m => m.major_name == "Software Engineering" ? 0 : 1)
                    .Select(m => (Guid?)m.major_id)
                    .FirstOrDefaultAsync(ct)
                : null,
            skills_completed = !isStudent,
            is_active = true,
            created_at = DateTime.UtcNow,
            updated_at = DateTime.UtcNow
        };
        db.users.Add(entity);
        db.user_roles.Add(new user_role { user_role_id = Guid.NewGuid(), user_id = entity.user_id, role_id = role.role_id });

        if (isStudent)
        {
            db.student_semesters.Add(new student_semester
            {
                user_id = entity.user_id,
                semester_id = semesterId,
                is_current = true,
                created_at = DateTime.UtcNow
            });
        }

        logger.LogInformation("Đã tạo tài khoản mẫu {Email} ({Role}).", email, roleName);
    }
}
