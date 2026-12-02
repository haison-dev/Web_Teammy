import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, ChevronDown, Compass, LayoutDashboard, LogOut, MessageSquare, Newspaper, UserRound, Users } from "lucide-react";
import NavMenu from "./NavMenu";
import { useSession } from "./hooks/useSession";
import { useInvitationNotifications } from "./hooks/useInvitationNotifications";
import { useProfileGate } from "./hooks/useProfileGate";
import NotificationList from "./NotificationList";
import Logo from "@/shared/components/Logo";
import ThemeToggle from "@/shared/components/ThemeToggle";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import CompleteProfileForm from "@/features/profile/components/CompleteProfileForm";

// Topbar sau khi đăng nhập: dải trên (logo, theme, thông báo, tài khoản) và thanh danh mục bên dưới.
// Danh mục ngăn cách bằng đường kẻ dọc, biểu tượng màu riêng, mục đang mở chữ xanh đậm. Logic nằm trong hooks/.

// Mỗi danh mục có ô icon màu riêng (tile); viết đủ tên class để Tailwind sinh được CSS.
const NAV_ITEMS = [
  { to: "/forum", label: "Diễn đàn", Icon: Newspaper, tile: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
  { to: "/discover", label: "Chủ đề", Icon: Compass, tile: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  {
    label: "Nhóm",
    Icon: Users,
    tile: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    // Mục cha sáng lên khi đang ở bất kỳ trang con nào.
    match: ["/my-group", "/workspace"],
    children: [
      { to: "/my-group", end: true, label: "Nhóm của tôi", description: "Thành viên, lời mời và đơn ứng tuyển", Icon: Users, tile: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
      { to: "/workspace", label: "Không gian làm việc", description: "Backlog, bảng công việc và cột mốc của nhóm", Icon: LayoutDashboard, tile: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" },
    ],
  },
  { to: "/messages", label: "Nhắn tin", Icon: MessageSquare, tile: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300" },
];

const ROLE_LABELS = { student: "SINH VIÊN", mentor: "MENTOR", moderator: "ĐIỀU PHỐI", admin: "QUẢN TRỊ" };

/** Hộp thả xuống (thông báo, tài khoản). */
const DROPDOWN = "card-raised absolute right-4 top-full z-50 mt-2 max-w-[calc(100vw-2rem)] overflow-hidden text-slate-900 sm:right-0 dark:text-slate-100";

function NavItem({ item }) {
  const { to, label, Icon, tile } = item;
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative flex shrink-0 items-center gap-2.5 px-4 py-2.5 font-display text-[15px] font-bold transition-colors ${
          isActive
            ? "text-blue-900 dark:text-blue-200"
            : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`icon-tile h-8 w-8 ${isActive ? "bg-blue-800 text-white dark:bg-blue-500" : tile}`}>
            <Icon size={17} />
          </span>
          {label}
          {/* Vạch chỉ mục đang mở */}
          {isActive && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-blue-700 dark:bg-blue-300" />}
        </>
      )}
    </NavLink>
  );
}

export default function MainLayout({ children, requireProfile = false }) {
  const { userInfo, role, isAuthenticated, signOut } = useSession();
  const gate = useProfileGate(requireProfile);
  const { notifications, processingId, accept, reject, getNotificationId } = useInvitationNotifications();
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bellRef = useClickOutside(() => setBellOpen(false), bellOpen);
  const menuRef = useClickOutside(() => setMenuOpen(false), menuOpen);
  const { pathname } = useLocation();
  const name = userInfo?.displayName || userInfo?.email || "Tài khoản";

  // Chuyển trang thì đóng các menu thả xuống.
  useEffect(() => {
    setBellOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-slate-950">
      <header className="sticky top-0 z-40">
        {/* Dải trên */}
        <div className="bg-slate-900 text-white dark:border-b dark:border-slate-800 dark:bg-slate-950">
          <div className="relative flex h-14 items-center justify-between gap-4 px-4">
            <Link
              to={isAuthenticated ? "/forum" : "/"}
              aria-label="Teammy"
              className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/5 px-3 py-1.5 hover:bg-white/10"
            >
              <Logo className="h-6 w-24" tone="light" />
              <span className="hidden border-l border-white/20 pl-3 text-xs font-medium text-white/70 md:block">Đồ án Capstone</span>
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <ThemeToggle />

                <div className="sm:relative" ref={bellRef}>
                  <button
                    type="button"
                    aria-label="Thông báo"
                    aria-expanded={bellOpen}
                    onClick={() => setBellOpen((v) => !v)}
                    className="btn-outline relative size-9"
                  >
                    <Bell size={18} />
                    {notifications.length > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-5 text-white">
                        {notifications.length}
                      </span>
                    )}
                  </button>
                  {bellOpen && (
                    <div className={`${DROPDOWN} w-80`}>
                      <p className="border-b border-slate-200 px-4 py-3 text-sm font-semibold dark:border-slate-700">Thông báo</p>
                      <NotificationList
                        items={notifications}
                        processingId={processingId}
                        getNotificationId={getNotificationId}
                        onAccept={accept}
                        onReject={reject}
                      />
                    </div>
                  )}
                </div>

                <div className="sm:relative" ref={menuRef}>
                  <button
                    type="button"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((v) => !v)}
                    className="flex items-center gap-3 rounded-xl px-2 py-1 text-left hover:bg-white/10"
                  >
                    {userInfo?.avatarUrl ? (
                      <img src={userInfo.avatarUrl} alt="" className="h-9 w-9 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-sm font-bold">
                        {name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="hidden flex-col items-start leading-tight sm:flex">
                      <span className="text-sm font-semibold">{name}</span>
                      <span className="mt-1 rounded bg-slate-950 px-1.5 py-px text-[10px] font-bold tracking-wide text-white dark:bg-slate-700">
                        {ROLE_LABELS[role] || ""}
                      </span>
                    </span>
                    <span className="hidden max-w-40 border-l border-white/20 pl-3 text-xs leading-tight text-white/70 lg:block">
                      <span className="block truncate">{userInfo?.majorName || "Chưa có chuyên ngành"}</span>
                      <span className="block truncate">{userInfo?.email}</span>
                    </span>
                    <ChevronDown size={16} className={`transition-transform ${menuOpen ? "rotate-180" : ""}`} />
                  </button>
                  {menuOpen && (
                    <div className={`${DROPDOWN} w-52 p-1.5 text-sm`}>
                      <Link to="/profile" className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <UserRound size={16} className="text-blue-700 dark:text-blue-300" /> Hồ sơ cá nhân
                      </Link>
                      <button
                        type="button"
                        onClick={() => signOut("/")}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/50"
                      >
                        <LogOut size={16} /> Đăng xuất
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <Link to="/login" className="btn-outline px-4 py-2 text-sm">
                  Đăng nhập
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Thanh danh mục */}
        {isAuthenticated && (
          <nav aria-label="Danh mục" className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {/* Căn trái, tràn ngang thì cuộn: còn chỗ để thêm danh mục sau này. */}
            <div className="flex items-center divide-x divide-slate-200 overflow-x-auto px-2 dark:divide-slate-800">
              {NAV_ITEMS.map((item) =>
                item.children ? <NavMenu key={item.label} item={item} /> : <NavItem key={item.to} item={item} />,
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="px-4 py-6 sm:px-6">
        {gate.needsProfile ? (
          // Chưa hoàn thiện hồ sơ: không hiện nội dung trang, chỉ hiện lời nhắc và form.
          <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white px-8 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">Hoàn thiện hồ sơ để tiếp tục</h1>
            <p className="mt-3 leading-7 text-slate-600 dark:text-slate-400">
              Chọn vị trí mong muốn và các kỹ năng của bạn để hệ thống gợi ý nhóm phù hợp.
            </p>
            <button
              type="button"
              onClick={gate.openForm}
              className="btn-primary mt-8 px-5 py-2.5 text-sm"
            >
              Hoàn thiện hồ sơ
            </button>
          </div>
        ) : (
          children || <Outlet />
        )}
      </main>
      <CompleteProfileForm open={gate.formOpen} profileData={gate.userInfo} onComplete={gate.complete} onClose={gate.closeForm} />
    </div>
  );
}
