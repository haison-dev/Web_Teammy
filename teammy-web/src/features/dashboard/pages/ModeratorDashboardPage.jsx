import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useModeratorDashboard } from "@/features/dashboard/hooks/useModeratorDashboard";

// Giao diện tạm. Toàn bộ logic nằm trong useModeratorDashboard.
export default function ModeratorDashboardPage() {
  const page = useModeratorDashboard();
  return <PagePlaceholder title="Moderator Dashboard" hook="useModeratorDashboard" data={page} />;
}
