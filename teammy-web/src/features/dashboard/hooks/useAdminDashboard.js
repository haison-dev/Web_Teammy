import { useQuery } from "@tanstack/react-query";
import { dashboardQueries } from "@/features/dashboard/api/dashboardQueries";

const ADMIN_STAT_CARDS = [
  { key: "totalUsers", title: "Tổng tài khoản" },
  { key: "activeAccounts", title: "Tài khoản đang bật" },
  { key: "disabledAccounts", title: "Tài khoản đã vô hiệu hóa" },
  { key: "lockedAccounts", title: "Tài khoản đang bị khóa" },
  { key: "successfulLogins7Days", title: "Lượt đăng nhập trong 7 ngày" },
  { key: "unhandledErrorsSinceStartup", title: "Lỗi API từ khi khởi động" },
];

export const useAdminDashboard = () => {
  const stats = useQuery(dashboardQueries.admin());
  return { loading: stats.isPending, error: stats.isError,
    cards: ADMIN_STAT_CARDS.map((card) => ({ ...card, value: stats.data?.[card.key] ?? "—" })) };
};
