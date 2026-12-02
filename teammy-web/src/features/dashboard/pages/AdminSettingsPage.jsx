import { Link } from "react-router-dom";
import { CalendarDays, GraduationCap, Settings, ShieldCheck, Users } from "lucide-react";
import { useAuthStore } from "@/features/auth/store/authStore";
import Avatar from "@/shared/components/Avatar";
import ThemeToggle from "@/shared/components/ThemeToggle";
import { AdminPage, Panel } from "@/shared/components/admin/AdminUi";

// Cài đặt: thông tin tài khoản đang đăng nhập, giao diện và lối tắtới các mụcấu hình hệ thống.
const SHORTCUTS = [
  { to: "/admin/semesters", icon: <CalendarDays size={18} />, tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", title: "Học kỳ và chính sách", text: "Mốc thời gian lập nhóm, chọn đề tài, quy mô nhóm." },
  { to: "/admin/majors", icon: <GraduationCap size={18} />, tone: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300", title: "Chuyên ngành", text: "Danh mục chuyên ngành của trường." },
  { to: "/admin/users", icon: <Users size={18} />, tone: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300", title: "Người dùng", text: "Tài khoản và phân quyền." },
  { to: "/admin/logs", icon: <ShieldCheck size={18} />, tone: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", title: "Nhật ký hệ thống", text: "Theo dõi hoạt động gần đây." },
];

export default function AdminSettingsPage() {
  const userInfo = useAuthStore((state) => state.userInfo);
  const name = userInfo?.displayName || userInfo?.email || "Quản trị viên";

  return (
    <AdminPage tone="slate" icon={<Settings size={22} />} title="Cài đặt" description="Tài khoản, giao diện và các mụcấu hình hệ thống.">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel tone="blue" title="Tài khoản" icon={<Users size={16} />}>
          <div className="flex items-center gap-4">
            <Avatar name={name} url={userInfo?.avatarUrl} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold text-ink">{name}</p>
              <p className="truncate text-sm text-ink-faint dark:text-ink-faint">{userInfo?.email}</p>
            </div>
          </div>
        </Panel>
        <Panel tone="violet" title="Giao diện" icon={<Settings size={16} />}>
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft dark:text-ink-faint">Chuyển giữa giao diện sáng và tối.</p>
            <ThemeToggle />
          </div>
        </Panel>
      </div>

      <Panel tone="emerald" title="Cấu hình hệ thống" icon={<Settings size={16} />}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {SHORTCUTS.map((s) => (
            <li key={s.to}>
              <Link to={s.to} className="flex items-start gap-3 rounded-xl border border-line p-4 hover:border-brand-200 hover:bg-brand-50">
                <span className={`icon-tile h-10 w-10 ${s.tone}`}>{s.icon}</span>
                <span>
                  <span className="block font-semibold text-ink">{s.title}</span>
                  <span className="block text-sm text-ink-faint dark:text-ink-faint">{s.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </AdminPage>
  );
}
