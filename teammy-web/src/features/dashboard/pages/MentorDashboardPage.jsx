import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMentorDashboard } from "@/features/dashboard/hooks/useMentorDashboard";

// Giao diện tạm. Toàn bộ logic nằm trong useMentorDashboard.
export default function MentorDashboardPage() {
  const page = useMentorDashboard();
  return <PagePlaceholder title="Mentor Dashboard" hook="useMentorDashboard" data={page} />;
}
