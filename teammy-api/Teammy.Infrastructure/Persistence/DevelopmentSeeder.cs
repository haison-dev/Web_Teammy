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

        await EnsureSkillsAsync(ct);
        var semester = await EnsureActiveSemesterAsync(ct);
        foreach (var account in accounts)
            await EnsureAccountAsync(account, semester.SemesterId, ct);

        await db.SaveChangesAsync(ct);

        await EnsureTopicsAsync(semester.SemesterId, ct);

        var studentPassword = accounts.FirstOrDefault(a => a.Role.Equals("student", StringComparison.OrdinalIgnoreCase))?.Password;
        await EnsureDemoStudentsAsync(semester.SemesterId, studentPassword, ct);
    }

    // Đề tài mẫu cho từng chuyên ngành (major_name → danh sách đề tài). Kỹ năng lưu dạng mảng JSON như TopicWriteRepository.
    private static readonly (string Major, (string Title, string Description, string[] Skills)[] Topics)[] TopicSeeds =
    [
        ("Software Engineering",
        [
            ("Hệ thống đặt lịch khám bệnh trực tuyến",
             "Website và ứng dụng di động cho phép bệnh nhân chọn bác sĩ, đặt lịch, nhận nhắc lịch qua email; phòng khám quản lý ca làm việc và hồ sơ khám.",
             ["react", "dotnet", "sql", "flutter"]),
            ("Nền tảng quản lý thực tập cho doanh nghiệp",
             "Kết nối sinh viên và doanh nghiệp: đăng tin thực tập, ứng tuyển, theo dõi tiến độ, đánh giá cuối kỳ của mentor doanh nghiệp.",
             ["vue", "java", "spring", "postgresql"]),
            ("Ứng dụng quản lý chi tiêu cá nhân có gợi ý tiết kiệm",
             "Ghi chép thu chi, phân loại tự động, biểu đồ theo tháng và gợi ý hạn mức chi tiêu dựa trên lịch sử.",
             ["react-native", "nodejs", "mongodb"]),
            ("Hệ thống CI/CD và giám sát cho dịch vụ microservices",
             "Xây dựng pipeline build, test, triển khai tự động lên Kubernetes; dashboard giám sát log, metric và cảnh báo.",
             ["docker", "kubernetes", "ci-cd", "linux"]),
            ("Công cụ kiểm thử tự động giao diện web",
             "Ghi lại thao tác người dùng thành kịch bản kiểm thử, chạy định kỳ trên nhiều trình duyệt và xuất báo cáo lỗi kèm ảnh chụp.",
             ["cypress", "selenium", "typescript", "test-automation"]),
            ("Sàn thương mại điện tử cho sản phẩm thủ công",
             "Người bán mở gian hàng, quản lý tồn kho, đơn hàng; người mua tìm kiếm, thanh toán trực tuyến và đánh giá sản phẩm.",
             ["nextjs", "nodejs", "postgresql", "tailwind"]),
        ]),
        ("Information Systems",
        [
            ("Hệ thống quản lý thư viện số của trường",
             "Quản lý đầu sách, mượn trả, đặt trước; thống kê lượt mượn theo khoa và gợi ý sách theo môn học.",
             ["sql", "dotnet", "react"]),
            ("Dashboard phân tích doanh số cho chuỗi cửa hàng",
             "Tổng hợp dữ liệu bán hàng từ nhiều chi nhánh, báo cáo doanh thu, tồn kho và dự báo nhu cầu theo mùa.",
             ["python", "sql", "postgresql"]),
            ("Hệ thống quản lý nhân sự và chấm công",
             "Hồ sơ nhân viên, chấm công bằng mã QR, tính lương theo ca và quy trình duyệt nghỉ phép nhiều cấp.",
             ["java", "spring", "sql", "react"]),
            ("Cổng tiếp nhận và xử lý phản ánh của sinh viên",
             "Sinh viên gửi phản ánh, theo dõi trạng thái; phòng ban phân loại, xử lý và báo cáo thời gian phản hồi.",
             ["nodejs", "mongodb", "vue"]),
        ]),
        ("Digital Product Design",
        [
            ("Thiết kế lại trải nghiệm ứng dụng ngân hàng cho người cao tuổi",
             "Nghiên cứu người dùng, xây dựng persona, thiết kế luồng chuyển tiền và tra cứu với chữ lớn, thao tác ít bước; kiểm thử khả dụng.",
             ["figma", "ux-research", "prototyping"]),
            ("Hệ thống thiết kế (design system) cho cổng thông tin trường",
             "Xây dựng bộ màu, kiểu chữ, thành phần giao diện và hướng dẫn sử dụng; áp dụng cho trang tuyển sinh và trang khoa.",
             ["figma", "design-system", "ui-design"]),
            ("Ứng dụng học từ vựng tiếng Anh theo phong cách trò chơi",
             "Thiết kế cơ chế điểm thưởng, chuỗi ngày học, minh họa nhân vật và hoạt ảnh phản hồi khi trả lời đúng sai.",
             ["figma", "motion-design", "illustration"]),
            ("Nghiên cứu và thiết kế ứng dụng đặt món tại căng tin",
             "Khảo sát thói quen sinh viên, thiết kế luồng đặt trước và nhận món theo khung giờ để giảm xếp hàng giờ cao điểm.",
             ["ux-research", "figma", "prototyping"]),
        ]),
    ];

    private async Task EnsureTopicsAsync(Guid semesterId, CancellationToken ct)
    {
        // Đề tài gán cho mentor mẫu; không có mentor thì bỏ qua.
        var mentor = await db.Users
            .Where(u => u.UserRoles.Any(r => r.Role.Name == "mentor"))
            .OrderBy(u => u.Email == "mentor@teammy.local" ? 0 : 1)
            .FirstOrDefaultAsync(ct);
        if (mentor is null)
            return;

        var majors = await db.Majors.ToDictionaryAsync(m => m.MajorName, m => m.MajorId, ct);
        var existing = (await db.Topics.Where(t => t.SemesterId == semesterId).Select(t => t.Title).ToListAsync(ct))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var added = 0;
        foreach (var (majorName, topics) in TopicSeeds)
        {
            if (!majors.TryGetValue(majorName, out var majorId))
                continue;

            foreach (var (title, description, skills) in topics.Where(t => !existing.Contains(t.Title)))
            {
                var topic = new Topic
                {
                    TopicId = Guid.NewGuid(),
                    SemesterId = semesterId,
                    MajorId = majorId,
                    Title = title,
                    Description = description,
                    Skills = System.Text.Json.JsonSerializer.Serialize(skills),
                    Status = "open",
                    CreatedBy = mentor.UserId,
                    CreatedAt = DateTime.UtcNow,
                };
                topic.Mentors.Add(mentor);
                db.Topics.Add(topic);
                added++;
            }
        }

        if (added == 0)
            return;
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Đã tạo {Count} đề tài mẫu.", added);
    }

    // Kỹ năng mẫu cho chuyên ngành Software Engineering (vai trò: frontend, backend, mobile, devops, qa).
    // Chỉ thêm token chưa có; bảng skill_dictionary rỗng thì form hoàn thiện hồ sơ không có kỹ năng để chọn.
    private static readonly (string Role, string[] Tokens)[] SoftwareEngineeringSkills =
    [
        ("frontend", ["react", "vue", "angular", "javascript", "typescript", "html", "css", "tailwind", "nextjs"]),
        ("backend", ["csharp", "dotnet", "java", "spring", "nodejs", "python", "sql", "postgresql", "mongodb", "rest-api"]),
        ("mobile", ["flutter", "react-native", "kotlin", "swift", "android", "ios"]),
        ("devops", ["docker", "kubernetes", "git", "ci-cd", "linux", "aws", "azure"]),
        ("qa", ["selenium", "cypress", "postman", "jest", "manual-testing", "test-automation"]),
    ];

    private async Task EnsureSkillsAsync(CancellationToken ct)
    {
        const string major = "Software Engineering";
        if (!await db.Majors.AnyAsync(m => m.MajorName == major, ct))
            return;

        var existing = (await db.SkillDictionaries.Select(s => s.Token).ToListAsync(ct)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var (role, tokens) in SoftwareEngineeringSkills)
            foreach (var token in tokens.Where(t => !existing.Contains(t)))
                db.SkillDictionaries.Add(new SkillDictionary { Token = token, Role = role, Major = major });

        await db.SaveChangesAsync(ct);

        // Alias là khóa chính nên không được trùng; token đích phải có trong từ điển.
        var allTokens = (await db.SkillDictionaries.Select(s => s.Token).ToListAsync(ct)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var aliases = (await db.SkillAliases.Select(a => a.Alias).ToListAsync(ct)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var (alias, token) in SkillAliasSeeds.Where(a => allTokens.Contains(a.Token) && !aliases.Contains(a.Alias)))
            db.SkillAliases.Add(new SkillAlias { Alias = alias, Token = token });

        await db.SaveChangesAsync(ct);
    }

    private static readonly (string Alias, string Token)[] SkillAliasSeeds =
    [
        ("js", "javascript"), ("ts", "typescript"), ("reactjs", "react"), ("react.js", "react"),
        ("vuejs", "vue"), ("vue.js", "vue"), ("angularjs", "angular"), ("next.js", "nextjs"),
        ("tailwindcss", "tailwind"), ("c#", "csharp"), (".net", "dotnet"), ("asp.net", "dotnet"),
        ("node", "nodejs"), ("node.js", "nodejs"), ("postgres", "postgresql"), ("mongo", "mongodb"),
        ("restful", "rest-api"), ("rn", "react-native"), ("k8s", "kubernetes"), ("cicd", "ci-cd"),
        ("testing", "manual-testing"), ("automation-testing", "test-automation"),
    ];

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

    // Sinh viên mẫu Software Engineering để thử luồng mời thành viên, ứng tuyển, chia việc.
    // Email sv01..sv10@teammy.local, cùng mật khẩu với tài khoản student mẫu. Kỹ năng chọn ngẫu nhiên nhưng cố định
    // (Random có seed) để mỗi máy ra cùng dữ liệu; mỗi người có ít nhất 3 kỹ năng thuộc vai trò chính, khớp quy tắc
    // của form hoàn thiện hồ sơ (tối thiểu 2 kỹ năng thuộc vai trò của vị trí mong muốn).
    private static readonly (string Name, string Gender)[] DemoStudents =
    [
        ("Nguyễn Minh Anh", "female"),
        ("Trần Quốc Bảo", "male"),
        ("Lê Thu Hà", "female"),
        ("Phạm Đức Huy", "male"),
        ("Võ Ngọc Lan", "female"),
        ("Đặng Gia Khang", "male"),
        ("Bùi Thanh Mai", "female"),
        ("Hoàng Tuấn Kiệt", "male"),
        ("Đỗ Khánh Linh", "female"),
        ("Ngô Hải Nam", "male"),
    ];

    private async Task EnsureDemoStudentsAsync(Guid semesterId, string? password, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(password))
            return;

        var major = await db.Majors.FirstOrDefaultAsync(m => m.MajorName == "Software Engineering", ct);
        var role = await db.Roles.FirstOrDefaultAsync(r => r.Name == "student", ct);
        if (major is null || role is null)
            return;

        var positions = await db.PositionLists.Where(p => p.MajorId == major.MajorId).ToListAsync(ct);
        var random = new Random(2026);
        var hash = passwords.Hash(password);
        var added = 0;

        for (var i = 0; i < DemoStudents.Length; i++)
        {
            var email = $"sv{i + 1:00}@teammy.local";
            // Gọi Random đủ số lần cho mọi người kể cả người đã có, để kỹ năng của từng người không đổi giữa các lần chạy.
            var (primaryRole, primaryTokens) = SoftwareEngineeringSkills[i % SoftwareEngineeringSkills.Length];
            var skills = primaryTokens.OrderBy(_ => random.Next()).Take(3).ToList();
            var extra = SoftwareEngineeringSkills.Where(r => r.Role != primaryRole).SelectMany(r => r.Tokens)
                .OrderBy(_ => random.Next()).Take(random.Next(1, 4));
            skills.AddRange(extra);
            var gpa = Math.Round(2.5 + random.NextDouble() * 1.4, 2);

            if (await db.Users.AnyAsync(u => u.Email == email, ct))
                continue;

            var (name, gender) = DemoStudents[i];
            var position = positions.FirstOrDefault(p => p.PositionName.Contains(primaryRole, StringComparison.OrdinalIgnoreCase));
            var user = new User
            {
                UserId = Guid.NewGuid(),
                Email = email,
                EmailVerified = true,
                DisplayName = name,
                PasswordHash = hash,
                StudentCode = $"SE18{i + 1:0000}",
                Gender = gender,
                MajorId = major.MajorId,
                Gpa = gpa,
                DesiredPositionId = position?.PositionId,
                Skills = System.Text.Json.JsonSerializer.Serialize(skills),
                SkillsCompleted = true,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            db.Users.Add(user);
            db.UserRoles.Add(new UserRole { UserRoleId = Guid.NewGuid(), UserId = user.UserId, RoleId = role.RoleId });
            db.StudentSemesters.Add(new StudentSemester { UserId = user.UserId, SemesterId = semesterId, IsCurrent = true, CreatedAt = DateTime.UtcNow });
            added++;
        }

        if (added == 0)
            return;
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Đã tạo {Count} sinh viên mẫu Software Engineering (sv01..sv10@teammy.local).", added);
    }
}
