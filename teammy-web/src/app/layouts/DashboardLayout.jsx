import { Outlet } from "react-router-dom";
import AppShell from "./AppShell";
import { getRoleMenus } from "./roleMenus";
import { useSession } from "./hooks/useSession";
import { useDashboardHeader } from "./hooks/useDashboardHeader";
import NotificationList from "./NotificationList";
import { getHomePath } from "@/features/auth/utils/roleUtils";

// Layout của mentor, điều phối viên và quản trị viên. Cùng khung AppShell với sinh viên, chỉ khác menu và thông báo.
export default function DashboardLayout({ role }) {
  const { userInfo, signOut } = useSession();
  const permissions = userInfo?.permissions;
  const { avatarUrl, notifications, unreadCount, markAllRead } = useDashboardHeader();

  return (
    <AppShell
      menus={getRoleMenus(role, permissions)}
      homePath={getHomePath(role)}
      profilePath="/profile"
      userInfo={{ ...userInfo, avatarUrl: avatarUrl || userInfo?.avatarUrl }}
      role={role}
      onSignOut={() => signOut("/login")}
      bell={{ count: unreadCount, onOpen: markAllRead, content: <NotificationList items={notifications} /> }}
    >
      <Outlet />
    </AppShell>
  );
}
