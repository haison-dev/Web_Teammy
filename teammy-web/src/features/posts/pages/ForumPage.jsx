import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useForum } from "@/features/posts/hooks/useForum";

// Giao diện tạm. Toàn bộ logic nằm trong useForum.
export default function ForumPage() {
  const page = useForum();
  return <PagePlaceholder title="Forum" hook="useForum" data={page} />;
}
