import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useAuditLogs } from "@/features/reports/hooks/useAuditLogs";

// Giao diện tạm. Toàn bộ logic nằm trong useAuditLogs.
export default function AuditLogsPage() {
  const page = useAuditLogs();
  return <PagePlaceholder title="Audit Logs" hook="useAuditLogs" data={page} />;
}
