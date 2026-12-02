import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMentorGroupDetail } from "@/features/groups/hooks/useMentorGroupDetail";

// Giao diện tạm. Toàn bộ logic nằm trong useMentorGroupDetail.
export default function MentorGroupDetailPage() {
  const page = useMentorGroupDetail();
  return <PagePlaceholder title="Group Detail (Mentor)" hook="useMentorGroupDetail" data={page} />;
}
