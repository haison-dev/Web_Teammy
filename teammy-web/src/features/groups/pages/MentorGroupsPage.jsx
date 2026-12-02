import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMentorGroups } from "@/features/groups/hooks/useMentorGroups";

// Giao diện tạm. Toàn bộ logic nằm trong useMentorGroups.
export default function MentorGroupsPage() {
  const page = useMentorGroups();
  return <PagePlaceholder title="My Groups (Mentor)" hook="useMentorGroups" data={page} />;
}
