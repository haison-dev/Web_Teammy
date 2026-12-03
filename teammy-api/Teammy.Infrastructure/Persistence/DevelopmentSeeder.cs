using System.Text.Json;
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
    private const string DefaultMentorEmail = "mentor@teammy";

    private sealed record DemoMentor(string Email, string Name, string Major, string AcademicTitle, string Department,
        string[] ResearchAreas, string Bio, string OfficeHours);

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

        var mentorPassword = accounts.FirstOrDefault(account =>
            string.Equals(account.Email.Trim(), DefaultMentorEmail, StringComparison.OrdinalIgnoreCase))?.Password
            ?? accounts.FirstOrDefault(account => string.Equals(account.Role, "mentor", StringComparison.OrdinalIgnoreCase))?.Password;

        await using (var transaction = await db.BeginOwnedTransactionAsync(ct))
        {
            var mentors = await EnsureDemoMentorsAsync(mentorPassword, ct);
            await EnsureTopicsAsync(semester.SemesterId, mentors, ct);
            await transaction.CommitAsync(ct);
        }

        var studentPassword = accounts.FirstOrDefault(a => a.Role.Equals("student", StringComparison.OrdinalIgnoreCase))?.Password;
        await EnsureDemoStudentsAsync(semester.SemesterId, studentPassword, ct);
    }

    private static readonly DemoMentor[] DemoMentors =
    [
        new(DefaultMentorEmail, "Nguyễn Minh Khoa", "Software Engineering", "TS.", "Bộ môn Kỹ nghệ phần mềm",
            ["Kiến trúc ứng dụng web", "API .NET và Node.js", "Thương mại điện tử", "Hệ thống đặt lịch"],
            "Hướng dẫn xây dựng ứng dụng web, thiết kế API và tích hợp quy trình đặt lịch, quản lý đơn hàng.",
            "Thứ 2, 14:00–16:00, trực tuyến"),
        new("mentor.enterprise@teammy", "Võ Quang Huy", "Software Engineering", "ThS.", "Bộ môn Kỹ nghệ phần mềm",
            ["Ứng dụng doanh nghiệp", "Java và Spring Boot", "Thiết kế quy trình thực tập"],
            "Hướng dẫn phân tích yêu cầu và triển khai nền tảng phối hợp giữa sinh viên, nhà trường và doanh nghiệp.",
            "Thứ 3, 09:00–11:00, trực tuyến"),
        new("mentor.mobile@teammy", "Trần Hoàng Vy", "Software Engineering", "ThS.", "Bộ môn Kỹ nghệ phần mềm",
            ["Phát triển di động", "React Native", "Ứng dụng tài chính cá nhân"],
            "Hướng dẫn phát triển ứng dụng di động, thiết kế luồng ghi nhận chi tiêu và đồng bộ dữ liệu.",
            "Thứ 3, 14:00–16:00, trực tuyến"),
        new("mentor.devops@teammy", "Lê Thành Sơn", "Software Engineering", "TS.", "Bộ môn Kỹ nghệ phần mềm",
            ["DevOps", "Kubernetes", "CI/CD", "Giám sát hệ thống"],
            "Hướng dẫn triển khai dịch vụ phân tán, tự động hóa pipeline và theo dõi log, metric, cảnh báo.",
            "Thứ 4, 09:00–11:00, trực tuyến"),
        new("mentor.qa@teammy", "Phạm Thanh Hà", "Software Engineering", "ThS.", "Bộ môn Kỹ nghệ phần mềm",
            ["Đảm bảo chất lượng phần mềm", "Kiểm thử tự động", "Kiểm thử đa trình duyệt"],
            "Hướng dẫn xây dựng kịch bản kiểm thử giao diện, chạy hồi quy và phân tích báo cáo lỗi.",
            "Thứ 4, 14:00–16:00, trực tuyến"),
        new("mentor.is@teammy", "Đặng Bảo Ngọc", "Information Systems", "TS.", "Bộ môn Hệ thống thông tin",
            ["Phân tích hệ thống", "Quy trình nghiệp vụ", "Cơ sở dữ liệu", "Hệ thống quản trị tổ chức"],
            "Hướng dẫn mô hình hóa quy trình và dữ liệu cho thư viện, nhân sự và dịch vụ hỗ trợ sinh viên.",
            "Thứ 5, 09:00–11:00, trực tuyến"),
        new("mentor.analytics@teammy", "Bùi Đức Nam", "Information Systems", "ThS.", "Bộ môn Hệ thống thông tin",
            ["Phân tích dữ liệu", "Business Intelligence", "Dự báo doanh số"],
            "Hướng dẫn chuẩn hóa dữ liệu, thiết kế dashboard điều hành và đánh giá mô hình dự báo bán lẻ.",
            "Thứ 5, 14:00–16:00, trực tuyến"),
        new("mentor.ux@teammy", "Nguyễn Thu Linh", "Digital Product Design", "ThS.", "Bộ môn Thiết kế sản phẩm số",
            ["Nghiên cứu người dùng", "Thiết kế bao hàm", "Kiểm thử khả dụng"],
            "Hướng dẫn khảo sát, tạo nguyên mẫu và kiểm thử trải nghiệm cho các nhóm người dùng có nhu cầu khác nhau.",
            "Thứ 6, 09:00–11:00, trực tuyến"),
        new("mentor.ui@teammy", "Lý Khánh An", "Digital Product Design", "ThS.", "Bộ môn Thiết kế sản phẩm số",
            ["Hệ thống thiết kế", "Thiết kế tương tác", "Motion Design", "Gamification"],
            "Hướng dẫn xây dựng thư viện giao diện, thiết kế chuyển động và cơ chế tương tác học tập.",
            "Thứ 6, 14:00–16:00, trực tuyến"),
    ];

    // Đề tài mẫu gắn với mentor theo cả chuyên ngành và phạm vi hướng dẫn.
    private static readonly (string Major, (string Title, string Description, string[] Skills, string MentorEmail)[] Topics)[] TopicSeeds =
    [
        ("Software Engineering",
        [
            ("Hệ thống đặt lịch khám bệnh trực tuyến",
             "Website và ứng dụng di động cho phép bệnh nhân chọn bác sĩ, đặt lịch, nhận nhắc lịch qua email; phòng khám quản lý ca làm việc và hồ sơ khám.",
             ["react", "dotnet", "sql", "flutter"], DefaultMentorEmail),
            ("Nền tảng quản lý thực tập cho doanh nghiệp",
             "Kết nối sinh viên và doanh nghiệp: đăng tin thực tập, ứng tuyển, theo dõi tiến độ, đánh giá cuối kỳ của mentor doanh nghiệp.",
             ["vue", "java", "spring", "postgresql"], "mentor.enterprise@teammy"),
            ("Ứng dụng quản lý chi tiêu cá nhân có gợi ý tiết kiệm",
             "Ghi chép thu chi, phân loại tự động, biểu đồ theo tháng và gợi ý hạn mức chi tiêu dựa trên lịch sử.",
             ["react-native", "nodejs", "mongodb"], "mentor.mobile@teammy"),
            ("Hệ thống CI/CD và giám sát cho dịch vụ microservices",
             "Xây dựng pipeline build, test, triển khai tự động lên Kubernetes; dashboard giám sát log, metric và cảnh báo.",
             ["docker", "kubernetes", "ci-cd", "linux"], "mentor.devops@teammy"),
            ("Công cụ kiểm thử tự động giao diện web",
             "Ghi lại thao tác người dùng thành kịch bản kiểm thử, chạy định kỳ trên nhiều trình duyệt và xuất báo cáo lỗi kèm ảnh chụp.",
             ["cypress", "selenium", "typescript", "test-automation"], "mentor.qa@teammy"),
            ("Sàn thương mại điện tử cho sản phẩm thủ công",
             "Người bán mở gian hàng, quản lý tồn kho, đơn hàng; người mua tìm kiếm, thanh toán trực tuyến và đánh giá sản phẩm.",
             ["nextjs", "nodejs", "postgresql", "tailwind"], DefaultMentorEmail),
        ]),
        ("Information Systems",
        [
            ("Hệ thống quản lý thư viện số của trường",
             "Quản lý đầu sách, mượn trả, đặt trước; thống kê lượt mượn theo khoa và gợi ý sách theo môn học.",
             ["sql", "dotnet", "react"], "mentor.is@teammy"),
            ("Dashboard phân tích doanh số cho chuỗi cửa hàng",
             "Tổng hợp dữ liệu bán hàng từ nhiều chi nhánh, báo cáo doanh thu, tồn kho và dự báo nhu cầu theo mùa.",
             ["python", "sql", "postgresql"], "mentor.analytics@teammy"),
            ("Hệ thống quản lý nhân sự và chấm công",
             "Hồ sơ nhân viên, chấm công bằng mã QR, tính lương theo ca và quy trình duyệt nghỉ phép nhiều cấp.",
             ["java", "spring", "sql", "react"], "mentor.is@teammy"),
            ("Cổng tiếp nhận và xử lý phản ánh của sinh viên",
             "Sinh viên gửi phản ánh, theo dõi trạng thái; phòng ban phân loại, xử lý và báo cáo thời gian phản hồi.",
             ["nodejs", "mongodb", "vue"], "mentor.is@teammy"),
        ]),
        ("Digital Product Design",
        [
            ("Thiết kế lại trải nghiệm ứng dụng ngân hàng cho người cao tuổi",
             "Nghiên cứu người dùng, xây dựng persona, thiết kế luồng chuyển tiền và tra cứu với chữ lớn, thao tác ít bước; kiểm thử khả dụng.",
             ["figma", "ux-research", "prototyping"], "mentor.ux@teammy"),
            ("Hệ thống thiết kế (design system) cho cổng thông tin trường",
             "Xây dựng bộ màu, kiểu chữ, thành phần giao diện và hướng dẫn sử dụng; áp dụng cho trang tuyển sinh và trang khoa.",
             ["figma", "design-system", "ui-design"], "mentor.ui@teammy"),
            ("Ứng dụng học từ vựng tiếng Anh theo phong cách trò chơi",
             "Thiết kế cơ chế điểm thưởng, chuỗi ngày học, minh họa nhân vật và hoạt ảnh phản hồi khi trả lời đúng sai.",
             ["figma", "motion-design", "illustration"], "mentor.ui@teammy"),
            ("Nghiên cứu và thiết kế ứng dụng đặt món tại căng tin",
             "Khảo sát thói quen sinh viên, thiết kế luồng đặt trước và nhận món theo khung giờ để giảm xếp hàng giờ cao điểm.",
             ["ux-research", "figma", "prototyping"], "mentor.ux@teammy"),
        ]),
    ];

    private async Task<IReadOnlyDictionary<string, User>> EnsureDemoMentorsAsync(string? password, CancellationToken ct)
    {
        var mentors = new Dictionary<string, User>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(password))
            return mentors;

        PasswordPolicy.EnsureValid(password);
        var roleId = await db.Roles.Where(role => role.Name == "mentor").Select(role => role.RoleId).SingleAsync(ct);
        var majors = await db.Majors.ToDictionaryAsync(major => major.MajorName, major => major.MajorId, ct);
        var emails = DemoMentors.Select(seed => seed.Email).ToArray();
        var accounts = await db.Users.Where(user => emails.Contains(user.Email))
            .Include(user => user.StaffProfile)
            .Include(user => user.UserRoles).ThenInclude(link => link.Role)
            .ToDictionaryAsync(user => user.Email, StringComparer.OrdinalIgnoreCase, ct);

        var now = DateTime.UtcNow;
        foreach (var seed in DemoMentors)
        {
            if (!majors.TryGetValue(seed.Major, out var majorId))
                continue;

            if (!accounts.TryGetValue(seed.Email, out var user))
            {
                user = new User
                {
                    UserId = Guid.NewGuid(),
                    Email = seed.Email,
                    EmailVerified = true,
                    DisplayName = seed.Name,
                    MajorId = majorId,
                    PasswordHash = passwords.Hash(password),
                    SkillsCompleted = true,
                    IsActive = true,
                    CreatedAt = now,
                    UpdatedAt = now
                };
                user.UserRoles.Add(new UserRole { UserRoleId = Guid.NewGuid(), UserId = user.UserId, RoleId = roleId });
                db.Users.Add(user);
            }
            else if (!user.IsActive || !user.UserRoles.Any(link => link.Role.Name == "mentor"))
            {
                continue;
            }

            user.MajorId ??= majorId;
            if (user.MajorId != majorId)
                continue;
            if (seed.Email == DefaultMentorEmail && user.DisplayName == "Local Mentor")
                user.DisplayName = seed.Name;

            var staff = user.StaffProfile ??= new StaffProfile { UserId = user.UserId, UpdatedAt = now };
            staff.AcademicTitle ??= seed.AcademicTitle;
            staff.Department ??= seed.Department;
            staff.ResearchAreas ??= JsonSerializer.Serialize(seed.ResearchAreas);
            staff.Bio ??= seed.Bio;
            staff.OfficeHours ??= seed.OfficeHours;

            mentors.Add(seed.Email, user);
        }

        await db.SaveChangesAsync(ct);
        return mentors;
    }

    private async Task EnsureTopicsAsync(Guid semesterId, IReadOnlyDictionary<string, User> mentors, CancellationToken ct)
    {
        if (mentors.Count == 0)
            return;

        var majors = await db.Majors.ToDictionaryAsync(major => major.MajorName, major => major.MajorId, ct);
        var existing = await db.Topics.Where(topic => topic.SemesterId == semesterId)
            .Include(topic => topic.Mentors).Include(topic => topic.Group)
            .ToDictionaryAsync(topic => topic.Title, StringComparer.OrdinalIgnoreCase, ct);
        var pendingTopicIds = (await db.Invitations.AsNoTracking()
            .Where(invitation => invitation.Group.SemesterId == semesterId && invitation.TopicId != null && invitation.Status == "pending")
            .Select(invitation => invitation.TopicId!.Value).ToListAsync(ct)).ToHashSet();
        var defaultMentorId = mentors.GetValueOrDefault(DefaultMentorEmail)?.UserId;

        var added = 0;
        var reassigned = 0;
        foreach (var (majorName, topics) in TopicSeeds)
        {
            if (!majors.TryGetValue(majorName, out var majorId))
                continue;

            foreach (var (title, description, skills, mentorEmail) in topics)
            {
                if (!mentors.TryGetValue(mentorEmail, out var mentor) || mentor.MajorId != majorId)
                    continue;

                if (existing.TryGetValue(title, out var current))
                {
                    // Chỉ thay người hướng dẫn mặc định của đề tài mẫu chưa đi vào luồng chọn đề tài.
                    if (defaultMentorId is Guid legacyId && mentor.UserId != legacyId
                        && current.MajorId == majorId && current.CreatedBy == legacyId
                        && current.Status == "open" && current.Group is null
                        && !pendingTopicIds.Contains(current.TopicId)
                        && current.Mentors.Count == 1 && current.Mentors.Single().UserId == legacyId)
                    {
                        current.Mentors.Clear();
                        current.Mentors.Add(mentor);
                        reassigned++;
                    }
                    continue;
                }

                var topic = new Topic
                {
                    TopicId = Guid.NewGuid(),
                    SemesterId = semesterId,
                    MajorId = majorId,
                    Title = title,
                    Description = description,
                    Skills = JsonSerializer.Serialize(skills),
                    Status = "open",
                    CreatedBy = mentor.UserId,
                    CreatedAt = DateTime.UtcNow
                };
                topic.Mentors.Add(mentor);
                db.Topics.Add(topic);
                added++;
            }
        }

        await db.SaveChangesAsync(ct);
        if (added > 0 || reassigned > 0)
            logger.LogInformation("Đã tạo {Added} đề tài mẫu và cập nhật mentor cho {Reassigned} đề tài mẫu.", added, reassigned);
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
        // Dùng kỳ sắp tới để có đủ thời gian thử tự lập nhóm trước khi sang giai đoạn chọn đề tài.
        var registrationEnd = today.AddDays(14);
        var currentPeriodMonth = 1 + (registrationEnd.Month - 1) / 4 * 4;
        var start = new DateOnly(registrationEnd.Year, currentPeriodMonth, 1).AddMonths(4);
        var season = start.Month switch
        {
            1 => "SPRING",
            5 => "SUMMER",
            _ => "FALL"
        };

        active = await db.Semesters.FirstOrDefaultAsync(s => s.Season == season && s.Year == start.Year, ct);
        if (active is null)
        {
            active = new Semester
            {
                SemesterId = Guid.NewGuid(),
                Season = season,
                Year = start.Year,
                StartDate = start,
                EndDate = start.AddMonths(4).AddDays(-1)
            };
            db.Semesters.Add(active);
        }
        active.IsActive = true;

        if (!await db.SemesterPolicies.AnyAsync(p => p.SemesterId == active.SemesterId, ct))
        {
            var semesterStart = active.StartDate ?? start;
            var teamEnd = today.AddDays(4);
            if (teamEnd >= semesterStart.AddDays(-9))
                teamEnd = semesterStart.AddDays(-10);

            db.SemesterPolicies.Add(new SemesterPolicy
            {
                SemesterId = active.SemesterId,
                TeamSelfSelectStart = teamEnd.AddDays(-11),
                TeamSelfSelectEnd = teamEnd,
                TeamSuggestStart = teamEnd.AddDays(1),
                TopicSelfSelectStart = teamEnd.AddDays(2),
                TopicSelfSelectEnd = teamEnd.AddDays(8),
                TopicSuggestStart = teamEnd.AddDays(9),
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
    // Email sv01..sv10@teammy, cùng mật khẩu với tài khoản student mẫu. Kỹ năng chọn ngẫu nhiên nhưng cố định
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
            var email = $"sv{i + 1:00}@teammy";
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
        logger.LogInformation("Đã tạo {Count} sinh viên mẫu Software Engineering (sv01..sv10@teammy).", added);
    }
}
