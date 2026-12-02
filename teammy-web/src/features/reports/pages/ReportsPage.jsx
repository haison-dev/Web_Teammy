import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useReports } from "@/features/reports/hooks/useReports";

// Giao diện tạm. Toàn bộ logic nằm trong useReports.
export default function ReportsPage() {
  const page = useReports();
  return <PagePlaceholder title="Reports" hook="useReports" data={page} />;
}
