import {
  BellRing,
  BookOpen,
  Briefcase,
  CalendarDays,
  ClipboardList,
  Compass,
  FileBarChart,
  Flag,
  GraduationCap,
  History,
  KeyRound,
  Home,
  Library,
  MailOpen,
  MessageSquare,
  Newspaper,
  ShieldCheck,
  Users,
} from "lucide-react";

// Menu trên thanh điều hướng theo vai trò.
// Mục: { key, label, path, Icon, end?, match?: string[] (tiền tố đường dẫn làm mục sáng lên), children?: Mục[] }
// Mỗi vai trò mở đầu bằng trang tổng quan "theo việc"; mục có children hiện thành menu thả xuống.

const MENUS = {
  student: [
    { key: "today", label: "Việc cần làm", path: "/today", Icon: Home },
    { key: "group", label: "Nhóm", path: "/my-group", Icon: Users, match: ["/my-group", "/workspace"] },
    { key: "topics", label: "Đề tài", path: "/discover", Icon: BookOpen },
    { key: "project-schedule", label: "Lịch đồ án", path: "/project-schedule", Icon: Flag },
    { key: "mentors", label: "Mentor", path: "/mentors", Icon: GraduationCap },
    { key: "forum", label: "Diễn đàn", path: "/forum", Icon: Newspaper },
    { key: "announcements", label: "Thông báo", path: "/announcements", Icon: BellRing },
    { key: "messages", label: "Tin nhắn", path: "/messages", Icon: MessageSquare },
  ],
  mentor: [
    { key: "dashboard", label: "Tổng quan", path: "/mentor/dashboard", Icon: Home },
    { key: "invitations", label: "Lời mời", path: "/mentor/invitations", Icon: MailOpen },
    { key: "groups", label: "Nhóm hướng dẫn", path: "/mentor/my-groups", Icon: Users },
    { key: "schedule", label: "Lịch hẹn", path: "/mentor/schedule", Icon: CalendarDays },
    { key: "project-schedule", label: "Lịch đồ án", path: "/mentor/project-schedule", Icon: Flag },
    { key: "topics", label: "Đề tài", path: "/mentor/my-topics", Icon: BookOpen },
    { key: "discover", label: "Tìm nhóm", path: "/mentor/discover", Icon: Compass },
    { key: "announcements", label: "Thông báo", path: "/mentor/announcements", Icon: BellRing },
    { key: "messages", label: "Tin nhắn", path: "/mentor/messages", Icon: MessageSquare },
  ],
  moderator: [
    { key: "dashboard", label: "Tổng quan", path: "/moderator/dashboard", Icon: Home },
    { key: "groups", label: "Nhóm", path: "/moderator/group", Icon: Users },
    { key: "students", label: "Sinh viên", path: "/moderator/semester-students", Icon: GraduationCap, permission: "semesters.students" },
    { key: "topics", label: "Đề tài", path: "/moderator/topic", Icon: BookOpen, match: ["/moderator/topic", "/moderator/import-topics"], permission: "topics.manage" },
    {
      key: "catalog",
      label: "Danh mục",
      Icon: Library,
      match: ["/moderator/majors", "/moderator/positions", "/moderator/skills"],
      permission: "catalog.manage",
      children: [
        { key: "majors", label: "Chuyên ngành", path: "/moderator/majors", Icon: ClipboardList },
        { key: "positions", label: "Vị trí", path: "/moderator/positions", Icon: ClipboardList },
        { key: "skills", label: "Kỹ năng", path: "/moderator/skills", Icon: ClipboardList },
      ],
    },
    { key: "semesters", label: "Học kỳ", path: "/moderator/semesters", Icon: CalendarDays, permission: ["semesters.manage", "semesters.policy"] },
    { key: "project-schedule", label: "Lịch đồ án", path: "/moderator/project-schedule", Icon: Flag, permission: "schedule.manage" },
    { key: "announcements", label: "Thông báo", path: "/moderator/notifications", Icon: BellRing, match: ["/moderator/notifications", "/moderator/announcements"] },
    { key: "moderation", label: "Kiểm duyệt", path: "/moderator/reports/moderation", Icon: ShieldCheck, permission: ["reports.moderate", "reports.manage_terms"] },
    // end: trang Kiểm duyệt nằm dưới /moderator/reports/moderation nhưng là mục riêng.
    { key: "reports", label: "Báo cáo", path: "/moderator/reports", end: true, Icon: FileBarChart, permission: "reports.export" },
  ],
  admin: [
    { key: "dashboard", label: "Tổng quan", path: "/admin/dashboard", Icon: Home },
    { key: "users", label: "Người dùng", path: "/admin/users", Icon: Users, match: ["/admin/users", "/admin/import-users"], permission: "users.view" },
    { key: "roles", label: "Phân quyền", path: "/admin/roles", Icon: KeyRound, permission: "roles.manage_permissions" },
    { key: "moderation", label: "Kiểm duyệt", path: "/admin/moderation", Icon: ShieldCheck, permission: ["reports.moderate", "reports.manage_terms"] },
    { key: "logs", label: "Nhật ký", path: "/admin/logs", Icon: History, permission: "system.audit_logs" },
    { key: "announcements", label: "Thông báo", path: "/admin/announcements", Icon: BellRing },
    // Trang nghiệp vụ của điều phối viên ở chế độ chỉ đọc (business.view): nút sửa bị ẩn theo quyền, API ghi vẫn từ chối.
    {
      key: "business",
      label: "Nghiệp vụ",
      Icon: Briefcase,
      match: ["/moderator"],
      permission: "business.view",
      children: [
        { key: "business-dashboard", label: "Tổng quan đào tạo", path: "/moderator/dashboard", Icon: Home },
        { key: "business-groups", label: "Nhóm", path: "/moderator/group", Icon: Users },
        { key: "business-monitoring", label: "Giám sát nhóm", path: "/moderator/group/monitoring", Icon: ShieldCheck },
        { key: "business-topics", label: "Đề tài", path: "/moderator/topic", Icon: BookOpen },
        { key: "business-semesters", label: "Học kỳ", path: "/moderator/semesters", Icon: CalendarDays },
        { key: "business-schedule", label: "Lịch đồ án", path: "/moderator/project-schedule", Icon: Flag },
        { key: "business-students", label: "Sinh viên theo kỳ", path: "/moderator/semester-students", Icon: GraduationCap },
        { key: "business-reports", label: "Báo cáo", path: "/moderator/reports", Icon: FileBarChart },
      ],
    },
  ],
};

// Mục có permission (một khóa hoặc danh sách, chỉ cần một) chỉ hiện khi người dùng có quyền đó.
const isAllowed = (item, permissions) =>
  !item.permission || [].concat(item.permission).some((key) => permissions.includes(key));

export const getRoleMenus = (role, permissions = []) =>
  (MENUS[role] || []).filter((item) => isAllowed(item, permissions));

// Độ dài tiền tố đường dẫn khớp với pathname (0 nếu không khớp); `end` chỉ khớp đúng cả đường dẫn.
const matchLength = (pathname, prefixes, end) =>
  Math.max(0, ...prefixes.filter((p) => (end ? pathname === p : pathname === p || pathname.startsWith(`${p}/`))).map((p) => p.length));

/**
 * Nhãn của mục menu ứng với trang đang mở, dùng làm tiêu đề tab. Mục khớp tiền tố dài nhất thắng;
 * bằng nhau thì mục con thắng mục cha (ví dụ "Chuyên ngành" thay vì "Danh mục"). Không khớp mục nào thì trả null.
 */
export const findActiveMenuLabel = (menus, pathname) => {
  const candidates = menus.flatMap((item) => [
    ...(item.children || []).map((child) => ({ label: child.label, length: matchLength(pathname, [child.path], child.end) })),
    { label: item.label, length: matchLength(pathname, [item.path, ...(item.match || [])].filter(Boolean), item.end) },
  ]);
  const best = candidates.reduce((top, c) => (c.length > top.length ? c : top), { label: null, length: 0 });
  return best.label;
};
