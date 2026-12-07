namespace Teammy.Domain.Authorization;

/// <summary>Một quyền hạn trong danh mục. Danh mục do code định nghĩa, admin chỉ bật hoặc tắt theo vai trò.</summary>
/// <param name="Key">Khóa dạng <c>module.action</c>.</param>
/// <param name="LockedForAdmin">Vai trò admin luôn có quyền này, không bỏ được.</param>
/// <param name="AdminOnly">Chỉ giao được cho admin, không giao cho vai trò khác.</param>
public sealed record PermissionDefinition(
    string Key,
    string Module,
    string Name,
    string Description,
    bool LockedForAdmin = false,
    bool AdminOnly = false);

public static class Permissions
{
    public static class Users
    {
        public const string View = "users.view";
        public const string Manage = "users.manage";
        public const string AssignRole = "users.assign_role";
        public const string ResetPassword = "users.reset_password";
        public const string ForceLogout = "users.force_logout";
    }

    public static class Roles
    {
        public const string ManagePermissions = "roles.manage_permissions";
    }

    public static class System
    {
        public const string AuditLogs = "system.audit_logs";
    }

    public static class Semesters
    {
        public const string Manage = "semesters.manage";
        public const string Policy = "semesters.policy";
        public const string Students = "semesters.students";
    }

    public static class Catalog
    {
        public const string Manage = "catalog.manage";
    }

    public static class Topics
    {
        public const string Manage = "topics.manage";
    }

    public static class Groups
    {
        public const string Monitor = "groups.monitor";
        public const string Intervene = "groups.intervene";
        public const string LifecycleOverride = "groups.lifecycle_override";
        public const string AssignTopicMentor = "groups.assign_topic_mentor";
    }

    public static class Schedule
    {
        public const string Manage = "schedule.manage";
    }

    public static class Announcements
    {
        public const string Global = "announcements.global";
        public const string AnyScope = "announcements.any_scope";
        public const string OwnGroups = "announcements.own_groups";
    }

    public static class Reports
    {
        public const string Export = "reports.export";
        public const string Submit = "posts.report";
        public const string Moderate = "reports.moderate";
        public const string ManageTerms = "reports.manage_terms";
    }

    public static class Dashboard
    {
        public const string Academic = "dashboard.academic";
    }

    public static class Business
    {
        // Xem các trang nghiệp vụ ở chế độ chỉ đọc để hỗ trợ khi có sự cố (đã chốt 2026-12-04, mặc định của admin).
        public const string View = "business.view";
    }

    // Chỉ khai báo các quyền đã có chức năng gắn kèm. Quyền của chức năng mới được thêm cùng chức năng đó.
    public static IReadOnlyList<PermissionDefinition> All { get; } =
    [
        new(Users.View, "Hệ thống", "Xem người dùng", "Xem danh sách và chi tiết người dùng.", LockedForAdmin: true),
        new(Users.Manage, "Hệ thống", "Quản lý tài khoản", "Tạo, sửa, vô hiệu hóa tài khoản. Khi giao cho vai trò khác chỉ áp dụng cho tài khoản sinh viên.", LockedForAdmin: true),
        new(Users.AssignRole, "Hệ thống", "Cấp vai trò", "Đổi vai trò của tài khoản.", LockedForAdmin: true, AdminOnly: true),
        new(Users.ResetPassword, "Hệ thống", "Đặt lại mật khẩu", "Đặt lại mật khẩu cho tài khoản. Khi giao cho vai trò khác chỉ áp dụng cho tài khoản sinh viên.", LockedForAdmin: true),
        new(Users.ForceLogout, "Hệ thống", "Đăng xuất tài khoản", "Đăng xuất tài khoản khỏi mọi thiết bị. Khi giao cho vai trò khác chỉ áp dụng cho tài khoản sinh viên.", LockedForAdmin: true),
        new(Roles.ManagePermissions, "Hệ thống", "Phân quyền cho vai trò", "Bật hoặc tắt quyền hạn của từng vai trò.", LockedForAdmin: true, AdminOnly: true),
        new(System.AuditLogs, "Hệ thống", "Xem nhật ký hệ thống", "Xem nhật ký hoạt động của toàn hệ thống."),

        new(Semesters.Manage, "Học kỳ", "Quản lý học kỳ", "Tạo, sửa, kích hoạt học kỳ."),
        new(Semesters.Policy, "Học kỳ", "Sửa lịch học kỳ", "Sửa các mốc thời gian của học kỳ."),
        new(Semesters.Students, "Học kỳ", "Thêm sinh viên vào kỳ", "Nhập danh sách sinh viên, cấp mật khẩu tạm."),

        new(Catalog.Manage, "Danh mục", "Quản lý danh mục", "Chuyên ngành, vị trí, kỹ năng."),
        new(Topics.Manage, "Đề tài", "Quản lý đề tài", "Tạo, sửa, xóa, nhập đề tài."),

        new(Groups.Monitor, "Nhóm", "Giám sát nhóm", "Xem workspace, điểm, nhận xét, nhật ký của mọi nhóm."),
        new(Groups.LifecycleOverride, "Nhóm", "Điều phối vòng đời nhóm", "Kích hoạt nhóm đặc biệt hoặc đóng nhóm thay mentor."),
        new(Groups.AssignTopicMentor, "Nhóm", "Điều phối đề tài và mentor", "Gán, đổi hoặc nhả đề tài, điều chỉnh mentor và xử lý lời mời mentor."),
        new(Groups.Intervene, "Nhóm", "Điều phối thành viên nhóm", "Xếp, chuyển, loại thành viên của mọi nhóm; bắt buộc nhập lý do."),

        new(Schedule.Manage, "Lịch đồ án", "Quản lý lịch đồ án", "Tạo mốc review, bảo vệ và xếp buổi cho từng nhóm."),

        new(Announcements.Global, "Thông báo", "Thông báo toàn hệ thống", "Gửi thông báo phạm vi toàn hệ thống."),
        new(Announcements.AnyScope, "Thông báo", "Thông báo mọi phạm vi", "Gửi thông báo theo mọi phạm vi nghiệp vụ."),
        new(Announcements.OwnGroups, "Thông báo", "Thông báo cho nhóm mình hướng dẫn", "Gửi thông báo cho các nhóm mình làm mentor."),

        new(Reports.Submit, "Diễn đàn", "Gửi báo cáo vi phạm", "Báo cáo bài đăng có nội dung vi phạm."),
        new(Reports.Moderate, "Diễn đàn", "Xử lý báo cáo vi phạm", "Xem và xử lý báo cáo theo phạm vi vai trò."),
        new(Reports.ManageTerms, "Diễn đàn", "Quản lý từ ngữ kiểm duyệt", "Cập nhật danh sách từ ngữ cần chặn hoặc xem lại."),
        new(Reports.Export, "Báo cáo", "Xuất báo cáo", "Xuất báo cáo Excel và xem thống kê."),
        new(Dashboard.Academic, "Báo cáo", "Dashboard đào tạo", "Xem số liệu đào tạo."),
        new(Business.View, "Hệ thống", "Xem nghiệp vụ (chỉ đọc)", "Xem tổng quan đào tạo, nhóm, đề tài, học kỳ, sinh viên trong kỳ và báo cáo để hỗ trợ khi có sự cố; không sửa được."),
    ];

    /// <summary>Quyền mặc định của từng vai trò. Dùng khi thêm quyền mới và khi "Khôi phục mặc định".</summary>
    public static IReadOnlyDictionary<string, IReadOnlyList<string>> Defaults { get; } =
        new Dictionary<string, IReadOnlyList<string>>
        {
            [RoleNames.Admin] =
            [
                Users.View, Users.Manage, Users.AssignRole, Users.ResetPassword, Users.ForceLogout,
                Roles.ManagePermissions, System.AuditLogs, Announcements.Global, Reports.Moderate, Reports.ManageTerms, Business.View
            ],
            [RoleNames.Moderator] =
            [
                Users.View, Semesters.Manage, Semesters.Policy, Semesters.Students, Catalog.Manage, Topics.Manage,
                Groups.Monitor, Groups.Intervene, Groups.AssignTopicMentor, Groups.LifecycleOverride, Schedule.Manage, Announcements.Global, Announcements.AnyScope, Reports.Export, Reports.Moderate, Reports.ManageTerms, Dashboard.Academic
            ],
            [RoleNames.Mentor] = [Announcements.OwnGroups],
            [RoleNames.Student] = [Reports.Submit],
        };
}

public static class RoleNames
{
    public const string Admin = "admin";
    public const string Moderator = "moderator";
    public const string Mentor = "mentor";
    public const string Student = "student";

    public static IReadOnlyList<string> All { get; } = [Admin, Moderator, Mentor, Student];
}
