import { Link, Outlet, useLocation } from "react-router-dom";
import { useSession } from "./hooks/useSession";
import { getHomePath } from "@/features/auth/utils/roleUtils";
import Logo from "@/shared/components/Logo";
import ThemeToggle from "@/shared/components/ThemeToggle";
import LoginModal from "@/features/auth/components/LoginModal";
import { useLoginModalStore } from "@/features/auth/store/loginModalStore";

const PRIMARY_BUTTON =
  "btn-primary px-4 py-2 text-sm";

const SECTIONS = [
  { href: "#gioi-thieu", label: "Giới thiệu" },
  { href: "#quy-trinh", label: "Quy trình" },
  { href: "#tinh-nang", label: "Tính năng" },
  { href: "#vai-tro", label: "Vai trò" },
];

// Header cho trang giới thiệu và đăng nhập (không có menu ứng dụng). Sau khi đăng nhập dùng MainLayout/DashboardLayout.
export default function PublicLayout({ children }) {
  const { isAuthenticated, role } = useSession();
  const { pathname } = useLocation();
  const appPath = getHomePath(role);
  const showLogin = useLoginModalStore((state) => state.show);

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Nền mờ trong suốt để nội dung trang chủ lướt bên dưới khi cuộn. */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4">
          <Link to="/" aria-label="Trang chủ Teammy">
            <Logo />
          </Link>

          {pathname === "/" && (
            <nav className="hidden items-center gap-7 text-sm text-ink-soft dark:text-ink-faint md:flex">
              {SECTIONS.map((s) => (
                <a key={s.href} href={s.href} className="transition-colors hover:text-ink">
                  {s.label}
                </a>
              ))}
            </nav>
          )}

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {isAuthenticated ? (
              <Link to={appPath} className={PRIMARY_BUTTON}>
                Vào ứng dụng
              </Link>
            ) : (
              // Trang /login đã có form nên không cần nút đăng nhập trên header.
              pathname !== "/login" && (
                <button type="button" onClick={showLogin} className={PRIMARY_BUTTON}>
                  Đăng nhập
                </button>
              )
            )}
          </div>
        </div>
      </header>
      <main>{children || <Outlet />}</main>
      <LoginModal />
    </div>
  );
}
