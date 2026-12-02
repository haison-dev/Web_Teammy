import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useGroupDetailPage } from "@/features/groups/hooks/useGroupDetailPage";

// Giao diện tạm. Toàn bộ logic nằm trong useGroupDetailPage.
export default function GroupDetailPage() {
  const page = useGroupDetailPage();
  return <PagePlaceholder title="Group Detail" hook="useGroupDetailPage" data={page} />;
}
