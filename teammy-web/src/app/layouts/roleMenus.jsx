import { GaugeIcon, UsersIcon, SearchIcon, SettingsIcon, HouseIcon, BellIcon, HistoryIcon, FileTextIcon, UserIcon, TagsIcon, LightbulbIcon, ChartColumnIcon, MessageSquareIcon, CalendarIcon } from "lucide-react";

export const getRoleMenus = (role) => {
  const roleMenus = {
    mentor: [
      {
        key: "dashboard",
        label: "Bảng điều khiển",
        path: "/mentor/dashboard",
        icon: <ChartColumnIcon size="1em" />,
      },
      {
        key: "discover",
        label: "Khám Phá",
        path: "/mentor/discover",
        icon: <HouseIcon size="1em" />,
      },
      {
        key: "invitations",
        label: "Lời mời",
        path: "/mentor/invitations",
        icon: <BellIcon size="1em" />,
      },
      {
        key: "my-topics",
        label: "Chủ Đề",
        path: "/mentor/my-topics",
        icon: <TagsIcon size="1em" />,
      },
      {
        key: "my-groups",
        label: "Nhóm Của Tôi",
        path: "/mentor/my-groups",
        icon: <UsersIcon size="1em" />,
      },
      {
        key: "chat",
        label: "Tin nhắn",
        path: "/mentor/messages",
        icon: <MessageSquareIcon size="1em" />,
      },
      // {
      //   key: "notifications",
      //   label: "Thông Báo",
      //   path: "/mentor/notifications",
      //   icon: <BellIcon size="1em" />,
      // },
    ],
    admin: [
      {
        key: "c",
        label: "Bảng điều khiển",
        path: "/admin/dashboard",
        icon: <HouseIcon size="1em" />,
      },
      {
        key: "users",
        label: "Quản Lý Người Dùng",
        path: "/admin/users",
        icon: <UsersIcon size="1em" />,
      },
      {
        key: "majors",
        label: "Quản Lý Chuyên Ngành",
        path: "/admin/majors",
        icon: <TagsIcon size="1em" />,
      },
      {
        key: "positions",
        label: "Quản Lý Vị Trí",
        path: "/admin/positions",
        icon: <SettingsIcon size="1em" />,
      },
      {
        key: "skills",
        label: "Quản lý kĩ năng",
        path: "/admin/skills",
        icon: <LightbulbIcon size="1em" />,
      },
      {
        key: "semesters",
        label: "Quản Lý Học Kỳ",
        path: "/admin/semesters",
        icon: <CalendarIcon size="1em" />,
      },
      {
        key: "logs",
        label: "Nhật Ký Kiểm Toán",
        path: "/admin/logs",
        icon: <HistoryIcon size="1em" />,
      },
      {
        key: "reports",
        label: "Báo Cáo",
        path: "/admin/reports",
        icon: <FileTextIcon size="1em" />,
      },
    ],
    moderator: [
      {
        key: "dashboard",
        label: "Bảng điều khiển",
        path: "/moderator/dashboard",
        icon: <HouseIcon size="1em" />,
      },
      {
        key: "group",
        label: "Quản Lý Nhóm",
        path: "/moderator/group",
        icon: <UsersIcon size="1em" />,
      },
      {
        key: "topic",
        label: "Quản Lý Chủ Đề",
        path: "/moderator/topic",
        icon: <TagsIcon size="1em" />,
      },
      {
        key: "notifications",
        label: "Thông Báo",
        path: "/moderator/notifications",
        icon: <BellIcon size="1em" />,
      },
    ],
    student: [
      {
        key: "project",
        label: "Nhóm Của Tôi",
        path: "/student/my-group",
        icon: <GaugeIcon size="1em" />,
      },
      {
        key: "discover",
        label: "Khám Phá Mentor",
        path: "/student/discover",
        icon: <SearchIcon size="1em" />,
      },
    ],
  };

  return role === "mentor"
    ? roleMenus[role] || []
    : [...(roleMenus[role] || [])];
};
