import { Outlet } from "react-router-dom";
import { Eye } from "lucide-react";
import AppShell from "./AppShell";
import { getRoleMenus } from "./roleMenus";
import { useSession } from "./hooks/useSession";
import { useDashboardHeader } from "./hooks/useDashboardHeader";
import NotificationList from "./NotificationList";
import { getHomePath, normalizeRole } from "@/features/auth/utils/roleUtils";
import { useAuthStore } from "@/features/auth/store/authStore";

// Layout của mentor, điều phối viên và quản trị viên. Cùng khung AppShell với sinh viên, chỉ khác menu và thông báo.
// Menu theo vai trò của phiên đăng nhập: admin mở trang nghiệp vụ /moderator/* vẫn giữ menu của admin.
export default function DashboardLayout({ role: areaRole }) {
  const role = normalizeRole(useAuthStore((state) => state.role)) || areaRole;
  const readOnlyVisit = role !== areaRole;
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
      {readOnlyVisit && (
        <p className="mb-5 flex items-center gap-2 rounded-2xl border border-line bg-sunken px-4 py-2.5 text-sm text-ink-soft">
          <Eye size={16} className="shrink-0" /> Bạn đang xem trang nghiệp vụ ở chế độ chỉ đọc. Các thao tác sửa thuộc về điều phối viên.
        </p>
      )}
      <Outlet />
    </AppShell>
  );
}
