import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";

// Hộp thoại nhập lý do báo cáo một bài đăng. Trạng thái nằm ở usePostReport của thẻ bài (PostCard).
export default function PostReportDialog({ post, report }) {
  return (
    <Modal open={report.open} onClose={() => report.setOpen(false)} title="Báo cáo bài đăng" description={post.title}
      footer={<>
        <button type="button" className={BUTTON_SECONDARY} onClick={() => report.setOpen(false)}>Hủy</button>
        <button type="button" className={BUTTON_PRIMARY} disabled={report.saving || !report.reason.trim()} onClick={report.submit}>Gửi báo cáo</button>
      </>}>
      <Field label="Lý do"><textarea className="field-input" rows={3} maxLength={500} value={report.reason}
        onChange={(event) => report.setReason(event.target.value)} /></Field>
    </Modal>
  );
}
