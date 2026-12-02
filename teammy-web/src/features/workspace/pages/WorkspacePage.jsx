import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useWorkspacePage } from "@/features/workspace/hooks/useWorkspacePage";

// Giao diện tạm. Toàn bộ logic nằm trong useWorkspacePage.
export default function WorkspacePage() {
  const page = useWorkspacePage();
  return <PagePlaceholder title="Workspace" hook="useWorkspacePage" data={page} />;
}
