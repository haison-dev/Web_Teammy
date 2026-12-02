import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useAdminDashboard } from "@/features/dashboard/hooks/useAdminDashboard";

// Giao diện tạm. Toàn bộ logic nằm trong useAdminDashboard.
export default function AdminDashboardPage() {
  const page = useAdminDashboard();
  return <PagePlaceholder title="Admin Dashboard" hook="useAdminDashboard" data={page} />;
}
