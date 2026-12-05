import { Activity, LayoutDashboard, Users, UserCheck, UserX, LockKeyhole, LogIn, CircleAlert } from "lucide-react";
import DashboardTodos from "@/features/todos/components/DashboardTodos";
import { useAdminDashboard } from "@/features/dashboard/hooks/useAdminDashboard";
import { AdminPage, StatCard } from "@/shared/components/admin/AdminUi";
import { GUIDES } from "@/shared/constants/guides";

const CARD_STYLES = {
  totalUsers: { Icon: Users, tone: "blue" },
  activeAccounts: { Icon: UserCheck, tone: "emerald" },
  disabledAccounts: { Icon: UserX, tone: "slate" },
  lockedAccounts: { Icon: LockKeyhole, tone: "amber" },
  successfulLogins7Days: { Icon: LogIn, tone: "blue" },
  unhandledErrorsSinceStartup: { Icon: CircleAlert, tone: "rose" },
};

export default function AdminDashboardPage() {
  const page = useAdminDashboard();

  return (
    <AdminPage guide={GUIDES.adminDashboard} tone="blue" icon={<LayoutDashboard size={22} />} title="Bảng điều khiển" description="Tài khoản, đăng nhập và vận hành hệ thống.">
      <DashboardTodos role="admin" />
      {page.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được chỉ số hệ thống.</p>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {page.cards.map((card) => {
          const { Icon, tone } = CARD_STYLES[card.key] ?? { Icon: Activity, tone: "slate" };
          return <StatCard key={card.key} icon={<Icon size={20} />} tone={tone} label={card.title} value={page.loading ? "…" : card.value} />;
        })}
      </div>
    </AdminPage>
  );
}
