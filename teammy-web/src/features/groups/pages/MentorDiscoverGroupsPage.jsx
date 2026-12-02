import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMentorDiscoverGroups } from "@/features/groups/hooks/useMentorGroups";

// Giao diện tạm. Toàn bộ logic nằm trong useMentorDiscoverGroups.
export default function MentorDiscoverGroupsPage() {
  const page = useMentorDiscoverGroups();
  return <PagePlaceholder title="Discover Groups" hook="useMentorDiscoverGroups" data={page} />;
}
