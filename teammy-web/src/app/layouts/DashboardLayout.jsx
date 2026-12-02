import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Bell, ChevronRight, LogOut } from "lucide-react";
import { getRoleMenus } from "./roleMenus";
import { useSession } from "./hooks/useSession";
import { useDashboardHeader } from "./hooks/useDashboardHeader";
import NotificationList from "./NotificationList";
import Logo from "@/shared/components/Logo";
import ThemeToggle from "@/shared/components/ThemeToggle";

export default function DashboardLayout({ role }) {
  const { userInfo, signOut } = useSession();
  const { avatarUrl, notifications, unreadCount, markAllRead } = useDashboardHeader();
  const [bellOpen, setBellOpen] = useState(false);
  const menus = getRoleMenus(role);

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:h-dvh md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:w-64 md:border-b-0 md:border-r">
        <div className="flex h-14 shrink-0 items-center px-4">
          <Logo />
        </div>
        <nav aria-label="Danh mục" className="flex gap-2 overflow-auto px-3 pb-3 md:flex-1 md:flex-col md:pt-2">
          {menus.map((item) => (
            <NavLink
              key={item.key}
              to={item.path}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2.5 rounded-lg border border-l-4 py-2 pl-2 pr-3 font-display text-sm font-bold transition-colors ${
                  isActive
                    ? "border-blue-200 border-l-blue-700 bg-blue-50 text-blue-950 dark:border-blue-900 dark:border-l-blue-400 dark:bg-blue-950 dark:text-blue-100"
                    : "border-slate-200 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span aria-hidden="true" className={`icon-tile size-8 text-base ${
                    isActive ? "bg-blue-800 text-white dark:bg-blue-700" : "bg-slate-100 text-blue-800 dark:bg-slate-800 dark:text-blue-300"
                  }`}>
                    {item.icon}
                  </span>
                  <span className="flex-1 whitespace-nowrap md:whitespace-normal">{item.label}</span>
                  <ChevronRight aria-hidden="true" size={14} className="hidden shrink-0 opacity-60 md:block" />
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative flex min-h-14 shrink-0 items-center justify-end gap-2 border-b border-slate-200 bg-white px-3 dark:border-slate-800 dark:bg-slate-900 sm:gap-3 sm:px-4">
          <ThemeToggle />
          <div className="md:relative">
            <button
              type="button"
              aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo"}
              aria-expanded={bellOpen}
              className="btn-outline relative size-9"
              onClick={() => {
                setBellOpen((v) => !v);
                markAllRead();
              }}
            >
              <Bell aria-hidden="true" size={18} />
              {unreadCount > 0 && (
                <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 px-1 text-[10px] leading-4 text-white">
                  {unreadCount}
                </span>
              )}
            </button>
            {bellOpen && (
              <div className="card-raised absolute right-3 top-full z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden md:right-0">
                <NotificationList items={notifications} />
              </div>
            )}
          </div>
          {avatarUrl && <img src={avatarUrl} alt="" className="hidden size-8 shrink-0 rounded-full object-cover sm:block" />}
          <span className="min-w-0 truncate text-sm font-bold">{userInfo?.displayName || userInfo?.email}</span>
          <button type="button" aria-label="Đăng xuất" className="btn-outline size-9 shrink-0 text-sm sm:w-auto sm:px-3" onClick={() => signOut("/login")}>
            <LogOut aria-hidden="true" size={16} />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </header>
        <main className="min-h-0 flex-1 md:overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
