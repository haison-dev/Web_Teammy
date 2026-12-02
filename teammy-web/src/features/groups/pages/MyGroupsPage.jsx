import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMyGroupsPage } from "@/features/groups/hooks/useMyGroupsPage";

// Giao diện tạm. Toàn bộ logic nằm trong useMyGroupsPage.
export default function MyGroupsPage() {
  const page = useMyGroupsPage();
  return <PagePlaceholder title="My Groups" hook="useMyGroupsPage" data={page} />;
}
