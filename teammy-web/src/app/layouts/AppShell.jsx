import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, LogOut, Moon, Sun, UserRound } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import Logo from "@/shared/components/Logo";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useThemeStore } from "@/shared/stores/themeStore";
import NavMenu, { NavItem } from "./NavMenu";
import { findActiveMenuLabel } from "./roleMenus";

// Khung chung sau khi đăng nhập cho mọi vai trò: thanh trên mỏng (logo, menu dạng viên thuốc, chuông, tài khoản).
// Màn hình hẹp: menu xuống dòng thứ hai và cuộn ngang. Mọi trang dùng chung một bề rộng (CONTAINER)
// để thanh trên và nội dung không dịch chuyển khi đổi trang; các trang không tự giới hạn chiều rộng lại.
//
// menus: getRoleMenus(role). bell: { count, onOpen?, content } (content là danh sách thông báo).
// homePath: nơi logo dẫn tới. profilePath: trang hồ sơ của vai trò.

const CONTAINER = "mx-auto max-w-[110rem] px-4 sm:px-6 lg:px-10";

const ROLE_LABELS = { student: "Sinh viên", mentor: "Mentor", moderator: "Điều phối viên", admin: "Quản trị viên" };

const DROPDOWN = "absolute right-0 top-full z-50 mt-2 animate-pop-in overflow-hidden rounded-3xl border border-line bg-surface shadow-pop";

function NotificationBell({ bell }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false), open);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={bell.count > 0 ? `Thông báo (${bell.count} mới)` : "Thông báo"}
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          bell.onOpen?.();
        }}
        className="btn-icon relative size-10"
      >
        <Bell size={19} />
        {bell.count > 0 && (
          <span className="absolute right-1 top-1 min-w-4 rounded-full bg-brand-500 px-1 text-center text-[10px] font-bold leading-4 text-white ring-2 ring-canvas">
            {bell.count}
          </span>
        )}
      </button>
      {open && (
        <div className={`${DROPDOWN} w-[22rem] max-w-[calc(100vw-2rem)]`}>
          <p className="border-b border-line px-4 py-3 text-sm font-bold text-ink">Thông báo</p>
          {bell.content}
        </div>
      )}
    </div>
  );
}

function AccountMenu({ userInfo, role, profilePath, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false), open);
  const { pathname } = useLocation();
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const name = userInfo?.displayName || userInfo?.email || "Tài khoản";
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Tài khoản"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center rounded-full p-0.5 ring-2 ring-transparent transition hover:ring-line-strong"
      >
        <Avatar name={name} url={userInfo?.avatarUrl} size="sm" />
      </button>
      {open && (
        <div className={`${DROPDOWN} w-72`}>
          <div className="flex items-center gap-3 border-b border-line p-4">
            <Avatar name={name} url={userInfo?.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{name}</p>
              <p className="truncate text-xs text-ink-faint">{userInfo?.email}</p>
              <p className="mt-1 text-xs font-semibold text-brand-600 dark:text-brand-300">
                {ROLE_LABELS[role] || role}
                {userInfo?.majorName ? ` · ${userInfo.majorName}` : ""}
              </p>
            </div>
          </div>
          <div className="p-1.5 text-sm">
            {profilePath && (
              <Link to={profilePath} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 font-medium text-ink hover:bg-sunken">
                <UserRound size={17} className="text-ink-faint" /> Hồ sơ cá nhân
              </Link>
            )}
            <button type="button" onClick={toggleTheme} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 font-medium text-ink hover:bg-sunken">
              {theme === "dark" ? <Sun size={17} className="text-ink-faint" /> : <Moon size={17} className="text-ink-faint" />}
              {theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <LogOut size={17} /> Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AppShell({ menus, homePath, profilePath, userInfo, role, bell, onSignOut, children }) {
  const { pathname } = useLocation();
  // Tab trình duyệt hiện tên mục menu đang mở.
  useDocumentTitle(findActiveMenuLabel(menus, pathname));
  const compact = menus.length > 7;
  const nav = menus.map((item) =>
    item.children ? <NavMenu key={item.key} item={item} compact={compact} /> : <NavItem key={item.key} item={item} compact={compact} />,
  );

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className={`${CONTAINER} flex h-16 items-center gap-6`}>
          <Link to={homePath} aria-label="Về trang chính" className="shrink-0">
            <Logo className="h-9" />
          </Link>
          <nav aria-label="Điều hướng chính" className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto md:flex">
            {nav}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {bell && <NotificationBell bell={bell} />}
            <AccountMenu userInfo={userInfo} role={role} profilePath={profilePath} onSignOut={onSignOut} />
          </div>
        </div>
        <nav aria-label="Điều hướng chính" className="flex gap-1 overflow-x-auto px-3 pb-2.5 md:hidden">
          {nav}
        </nav>
      </header>
      <main className={`${CONTAINER} py-8 sm:py-10`}>{children}</main>
    </div>
  );
}
