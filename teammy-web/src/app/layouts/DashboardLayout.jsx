import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { getRoleMenus } from "./roleMenus";
import { useSession } from "./hooks/useSession";
import { useDashboardHeader } from "./hooks/useDashboardHeader";
import NotificationList from "./NotificationList";

// Layout tạm cho admin, moderator, mentor. Logic nằm trong hooks/; thay phần JSX khi thiết kế lại.
export default function DashboardLayout({ role }) {
  const { t } = useTranslation();
  const { userInfo, language, toggleLanguage, signOut } = useSession();
  const { avatarUrl, notifications, unreadCount, markAllRead } = useDashboardHeader();
  const [bellOpen, setBellOpen] = useState(false);
  const menus = getRoleMenus(role, language);

  return (
    <div className="flex h-screen">
      <aside className="flex w-56 flex-col gap-1 border-r bg-white p-3">
        <div className="mb-3 font-black">Teammy.</div>
        {menus.map((item) => (
          <NavLink
            key={item.key}
            to={item.path}
            className={({ isActive }) => `flex items-center gap-2 rounded px-2 py-1 ${isActive ? "bg-gray-100 font-semibold" : ""}`}
          >
            {item.icon}
            {item.label}
          </NavLink>
        ))}
        <button type="button" className="mt-auto text-left" onClick={() => signOut("/login")}>
          {t("logout") || "Logout"}
        </button>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-end gap-3 border-b bg-white px-4">
          <button type="button" onClick={toggleLanguage}>{language}</button>
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setBellOpen((v) => !v);
                markAllRead();
              }}
            >
              Bell ({unreadCount})
            </button>
            {bellOpen && (
              <div className="absolute right-0 z-50 mt-2 w-80 rounded border bg-white shadow">
                <NotificationList items={notifications} />
              </div>
            )}
          </div>
          {avatarUrl && <img src={avatarUrl} alt="" className="h-8 w-8 rounded-full" />}
          <span>{userInfo?.displayName || userInfo?.email}</span>
        </header>
        <main className="flex-1 overflow-y-auto bg-white">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
