import {
  BellRing,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Compass,
  FileBarChart,
  GraduationCap,
  History,
  Home,
  Library,
  MailOpen,
  MessageSquare,
  Newspaper,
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
    { key: "mentors", label: "Mentor", path: "/mentors", Icon: GraduationCap },
    { key: "forum", label: "Diễn đàn", path: "/forum", Icon: Newspaper },
    { key: "messages", label: "Tin nhắn", path: "/messages", Icon: MessageSquare },
  ],
  mentor: [
    { key: "dashboard", label: "Tổng quan", path: "/mentor/dashboard", Icon: Home },
    { key: "invitations", label: "Lời mời", path: "/mentor/invitations", Icon: MailOpen },
    { key: "groups", label: "Nhóm hướng dẫn", path: "/mentor/my-groups", Icon: Users },
    { key: "topics", label: "Đề tài", path: "/mentor/my-topics", Icon: BookOpen },
    { key: "discover", label: "Tìm nhóm", path: "/mentor/discover", Icon: Compass },
    { key: "messages", label: "Tin nhắn", path: "/mentor/messages", Icon: MessageSquare },
  ],
  moderator: [
    { key: "dashboard", label: "Tổng quan", path: "/moderator/dashboard", Icon: Home },
    { key: "groups", label: "Nhóm", path: "/moderator/group", Icon: Users },
    { key: "students", label: "Sinh viên", path: "/moderator/semester-students", Icon: GraduationCap },
    { key: "topics", label: "Đề tài", path: "/moderator/topic", Icon: BookOpen, match: ["/moderator/topic", "/moderator/import-topics"] },
    { key: "announcements", label: "Thông báo", path: "/moderator/notifications", Icon: BellRing },
  ],
  admin: [
    { key: "dashboard", label: "Tổng quan", path: "/admin/dashboard", Icon: Home },
    { key: "users", label: "Người dùng", path: "/admin/users", Icon: Users, match: ["/admin/users", "/admin/import-users"] },
    {
      key: "catalog",
      label: "Danh mục",
      Icon: Library,
      match: ["/admin/majors", "/admin/positions", "/admin/skills"],
      children: [
        { key: "majors", label: "Chuyên ngành", path: "/admin/majors", Icon: ClipboardList },
        { key: "positions", label: "Vị trí", path: "/admin/positions", Icon: ClipboardList },
        { key: "skills", label: "Kỹ năng", path: "/admin/skills", Icon: ClipboardList },
      ],
    },
    { key: "semesters", label: "Học kỳ", path: "/admin/semesters", Icon: CalendarDays },
    { key: "logs", label: "Nhật ký", path: "/admin/logs", Icon: History },
    { key: "reports", label: "Báo cáo", path: "/admin/reports", Icon: FileBarChart },
  ],
};

export const getRoleMenus = (role) => MENUS[role] || [];
