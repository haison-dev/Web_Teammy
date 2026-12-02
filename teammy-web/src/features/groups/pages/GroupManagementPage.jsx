import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useGroupManagement } from "@/features/groups/hooks/useGroupManagement";

// Giao diện tạm. Toàn bộ logic nằm trong useGroupManagement.
export default function GroupManagementPage() {
  const page = useGroupManagement();
  return <PagePlaceholder title="Group Management" hook="useGroupManagement" data={page} />;
}
