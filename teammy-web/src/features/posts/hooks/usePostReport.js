import { useState } from "react";
import { moderationApi } from "@/features/posts/api/moderationApi";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

// Gửi báo cáo vi phạm cho một bài đăng diễn đàn.
export function usePostReport(postId) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [reported, setReported] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await moderationApi.submit(postId, reason.trim());
      setReported(true);
      setOpen(false);
      notify.success("Đã gửi báo cáo.");
    } catch (error) {
      notifyError(error, "Không thể gửi báo cáo.");
    } finally {
      setSaving(false);
    }
  };

  return { open, setOpen, reason, setReason, saving, reported, submit };
}
