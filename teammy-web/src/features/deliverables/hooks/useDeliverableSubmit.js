import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { deliverableApi } from "@/features/deliverables/api/deliverableApi";
import { invalidateDeliverables } from "@/features/deliverables/api/deliverableQueries";
import { useFilePicker } from "@/shared/hooks/useFilePicker";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState } from "@/shared/hooks/useFormState";
import { notifyError } from "@/shared/utils/notifyError";

const EMPTY = { note: "", linkUrl: "" };

/** Kiểm tra tệp và link theo loại yêu cầu; trả về lỗi gắn vào ô link, hoặc "" nếu hợp lệ. */
const checkKind = (kind, fileCount, link) => {
  if (kind === "file") return fileCount === 0 ? "Yêu cầu này cần ít nhất một tệp." : link ? "Yêu cầu này chỉ nhận tệp, hãy bỏ link." : "";
  if (kind === "link") return !link ? "Vui lòng dán link bài nộp." : fileCount > 0 ? "Yêu cầu này chỉ nhận link, hãy bỏ tệp." : "";
  return fileCount === 0 && !link ? "Vui lòng đính kèm tệp hoặc dán link bài nộp." : "";
};

/** Form nộp bài (hoặc nộp phiên bản mới) cho một yêu cầu nộp theo mốc. */
export const useDeliverableSubmit = ({ groupId, requirement, onDone }) => {
  const queryClient = useQueryClient();
  const picker = useFilePicker();
  const { files } = picker;
  const [submitting, setSubmitting] = useState(false);
  const form = useFormState({
    initialValues: EMPTY,
    rules: {
      note: [{ max: 1000, message: "Ghi chú tối đa 1000 ký tự." }],
      linkUrl: [{ pattern: /^https:\/\/\S+$/i, message: "Link phải bắt đầu bằng https://." }, { max: 500, message: "Link tối đa 500 ký tự." }],
    },
  });

  const close = () => {
    form.resetFields(EMPTY);
    picker.reset();
    onDone?.();
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return; // Lỗi đã hiện tại ô nhập.
    }
    const link = values.linkUrl.trim();
    const kindError = checkKind(requirement.kind, files.length, link);
    if (kindError) {
      form.setErrors({ linkUrl: kindError });
      return;
    }
    const body = new FormData();
    if (values.note.trim()) body.append("note", values.note.trim());
    if (link) body.append("linkUrl", link);
    files.forEach((file) => body.append("files", file));

    setSubmitting(true);
    try {
      await deliverableApi.submit(groupId, requirement.requirementId, body);
      await invalidateDeliverables(queryClient, groupId);
      notify.success("Đã nộp sản phẩm.");
      close();
    } catch (error) {
      notifyError(error, "Nộp sản phẩm thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return { form, picker, submitting, submit, close };
};
