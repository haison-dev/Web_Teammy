import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMentorTopics } from "@/features/topics/hooks/useMentorTopics";

// Giao diện tạm. Toàn bộ logic nằm trong useMentorTopics.
export default function MentorTopicsPage() {
  const page = useMentorTopics();
  return <PagePlaceholder title="My Topics" hook="useMentorTopics" data={page} />;
}
