import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useWorkspacePage } from "@/features/workspace/hooks/useWorkspacePage";

// Giao diện tạm. Toàn bộ logic nằm trong useWorkspacePage. Không gian làm việc thuộc về một nhóm (/my-group/:id/workspace).
export default function WorkspacePage() {
  const page = useWorkspacePage();
  return (
    <>
      <Link
        to={page.groupPath}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft size={16} />
        Quay lại nhóm
      </Link>
      <PagePlaceholder title="Workspace" hook="useWorkspacePage" data={page} />
    </>
  );
}
