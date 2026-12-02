import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useTopicImport } from "@/features/topics/hooks/useTopicImport";

// Giao diện tạm. Toàn bộ logic nằm trong useTopicImport.
export default function ImportTopicsPage() {
  const page = useTopicImport();
  return <PagePlaceholder title="Import Topics" hook="useTopicImport" data={page} />;
}
