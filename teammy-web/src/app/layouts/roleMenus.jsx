import { getTranslation } from "@/shared/i18n/translations";
import { GaugeIcon, UsersIcon, SearchIcon, SettingsIcon, HouseIcon, BellIcon, HistoryIcon, FileTextIcon, UserIcon, TagsIcon, LightbulbIcon, ChartColumnIcon, MessageSquareIcon, CalendarIcon } from "lucide-react";

export const getRoleMenus = (role, language = "EN") => {
  const roleMenus = {
    mentor: [
      {
        key: "dashboard",
        label: getTranslation("dashboard", language),
        path: "/mentor/dashboard",
        icon: <ChartColumnIcon size="1em" />,
      },
      {
        key: "discover",
        label: getTranslation("discover", language),
        path: "/mentor/discover",
        icon: <HouseIcon size="1em" />,
      },
      {
        key: "invitations",
        label: getTranslation("invitations", language),
        path: "/mentor/invitations",
        icon: <BellIcon size="1em" />,
      },
      {
        key: "my-topics",
        label: getTranslation("topics", language),
        path: "/mentor/my-topics",
        icon: <TagsIcon size="1em" />,
      },
      {
        key: "my-groups",
        label: getTranslation("myGroups", language),
        path: "/mentor/my-groups",
        icon: <UsersIcon size="1em" />,
      },
      {
        key: "chat",
        label: getTranslation("messages", language),
        path: "/mentor/messages",
        icon: <MessageSquareIcon size="1em" />,
      },
      // {
      //   key: "notifications",
      //   label: getTranslation("notifications", language),
      //   path: "/mentor/notifications",
      //   icon: <BellIcon size="1em" />,
      // },
    ],
    admin: [
      {
        key: "c",
        label: getTranslation("dashboard", language),
        path: "/admin/dashboard",
        icon: <HouseIcon size="1em" />,
      },
      {
        key: "users",
        label: getTranslation("managementUsers", language),
        path: "/admin/users",
        icon: <UsersIcon size="1em" />,
      },
      {
        key: "majors",
        label: getTranslation("managementMajors", language),
        path: "/admin/majors",
        icon: <TagsIcon size="1em" />,
      },
      {
        key: "positions",
        label: getTranslation("managementPositions", language),
        path: "/admin/positions",
        icon: <SettingsIcon size="1em" />,
      },
      {
        key: "skills",
        label: getTranslation("managementSkills", language),
        path: "/admin/skills",
        icon: <LightbulbIcon size="1em" />,
      },
      {
        key: "semesters",
        label: getTranslation("semesterManagement", language),
        path: "/admin/semesters",
        icon: <CalendarIcon size="1em" />,
      },
      {
        key: "logs",
        label: getTranslation("auditLogs", language),
        path: "/admin/logs",
        icon: <HistoryIcon size="1em" />,
      },
      {
        key: "reports",
        label: getTranslation("report", language),
        path: "/admin/reports",
        icon: <FileTextIcon size="1em" />,
      },
    ],
    moderator: [
      {
        key: "dashboard",
        label: getTranslation("dashboard", language),
        path: "/moderator/dashboard",
        icon: <HouseIcon size="1em" />,
      },
      {
        key: "group",
        label: getTranslation("groupManagement", language),
        path: "/moderator/group",
        icon: <UsersIcon size="1em" />,
      },
      {
        key: "topic",
        label: getTranslation("topicManagement", language),
        path: "/moderator/topic",
        icon: <TagsIcon size="1em" />,
      },
      {
        key: "ai",
        label: getTranslation("aiAssistant", language),
        path: "/moderator/ai-assistant",
        icon: <LightbulbIcon size="1em" />,
      },
      {
        key: "notifications",
        label: getTranslation("notifications", language),
        path: "/moderator/notifications",
        icon: <BellIcon size="1em" />,
      },
    ],
    student: [
      {
        key: "project",
        label: getTranslation("myGroups", language),
        path: "/student/my-group",
        icon: <GaugeIcon size="1em" />,
      },
      {
        key: "discover",
        label: getTranslation("discoverMentors", language),
        path: "/student/discover",
        icon: <SearchIcon size="1em" />,
      },
    ],
  };

  return role === "mentor"
    ? roleMenus[role] || []
    : [...(roleMenus[role] || [])];
};
