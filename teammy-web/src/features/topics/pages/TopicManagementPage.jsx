import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useTopicManagement } from "@/features/topics/hooks/useTopicManagement";

// Giao diện tạm. Toàn bộ logic nằm trong useTopicManagement.
export default function TopicManagementPage() {
  const page = useTopicManagement();
  return <PagePlaceholder title="Topic Management" hook="useTopicManagement" data={page} />;
}
