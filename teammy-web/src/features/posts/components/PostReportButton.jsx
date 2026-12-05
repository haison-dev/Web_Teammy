import { Flag } from "lucide-react";
import { usePermission } from "@/features/auth/hooks/usePermission";
import { usePostReport } from "@/features/posts/hooks/usePostReport";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";

export default function PostReportButton({ post }) {
  const allowed = usePermission("posts.report");
  const report = usePostReport(post.id);
  if (!allowed) return null;

  return (
    <>
      <button type="button" className="btn-outline px-3 py-1.5 text-xs" disabled={report.reported} onClick={() => report.setOpen(true)}>
        <Flag size={14} />{report.reported ? "Đã báo cáo" : "Báo cáo bài này"}
      </button>
      <Modal open={report.open} onClose={() => report.setOpen(false)} title="Báo cáo bài đăng" description={post.title}
        footer={<>
          <button type="button" className={BUTTON_SECONDARY} onClick={() => report.setOpen(false)}>Hủy</button>
          <button type="button" className={BUTTON_PRIMARY} disabled={report.saving || !report.reason.trim()} onClick={report.submit}>Gửi báo cáo</button>
        </>}>
        <Field label="Lý do"><textarea className="field-input" rows={3} maxLength={500} value={report.reason}
          onChange={(event) => report.setReason(event.target.value)} /></Field>
      </Modal>
    </>
  );
}
