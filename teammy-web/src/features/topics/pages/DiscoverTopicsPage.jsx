import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useDiscoverTopics } from "@/features/topics/hooks/useDiscoverTopics";

// Giao diện tạm. Toàn bộ logic nằm trong useDiscoverTopics.
export default function DiscoverTopicsPage() {
  const page = useDiscoverTopics();
  return <PagePlaceholder title="Discover Topics" hook="useDiscoverTopics" data={page} />;
}
