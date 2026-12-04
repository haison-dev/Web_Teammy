import { useState } from "react";
import { Flag } from "lucide-react";
import { usePermission } from "@/features/auth/hooks/usePermission";
import { moderationApi } from "@/features/posts/api/moderationApi";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

export default function PostReportButton({ post }) {
  const allowed = usePermission("posts.report");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [reported, setReported] = useState(false);
  if (!allowed) return null;

  const submit = async () => {
    setSaving(true);
    try {
      await moderationApi.submit(post.id, reason.trim());
      setReported(true);
      setOpen(false);
      notify.success("Đã gửi báo cáo.");
    } catch (error) {
      notifyError(error, "Không thể gửi báo cáo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button type="button" className="btn-outline px-3 py-1.5 text-xs" disabled={reported} onClick={() => setOpen(true)}>
        <Flag size={14} />{reported ? "Đã báo cáo" : "Báo cáo bài này"}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Báo cáo bài đăng" description={post.title}
        footer={<>
          <button type="button" className={BUTTON_SECONDARY} onClick={() => setOpen(false)}>Hủy</button>
          <button type="button" className={BUTTON_PRIMARY} disabled={saving || !reason.trim()} onClick={submit}>Gửi báo cáo</button>
        </>}>
        <Field label="Lý do"><textarea className="field-input" rows={3} maxLength={500} value={reason}
          onChange={(event) => setReason(event.target.value)} /></Field>
      </Modal>
    </>
  );
}
