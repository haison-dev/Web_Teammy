import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { requestApi } from "@/features/requests/api/requestApi";
import { requestKeys } from "@/features/requests/api/requestQueries";
import { MAX_FILES, MAX_FILE_SIZE } from "@/features/requests/utils/requestUtils";
import { useFormState } from "@/shared/hooks/useFormState";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const EMPTY = { note: "", linkUrl: "" };

/** Form nhóm nộp bài (hoặc nộp lại) cho một yêu cầu: tệp đính kèm, link và ghi chú; cần ít nhất tệp hoặc link. */
export const useSubmitWork = ({ groupId, request, onDone }) => {
  const queryClient = useQueryClient();
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const form = useFormState({
    initialValues: EMPTY,
    rules: {
      note: [{ max: 2000, message: "Ghi chú tối đa 2000 ký tự." }],
      linkUrl: [{ type: "url", message: "Link phải bắt đầu bằng http:// hoặc https://." }, { max: 500, message: "Link tối đa 500 ký tự." }],
    },
  });

  const addFiles = (fileList) => {
    const picked = Array.from(fileList || []);
    const tooBig = picked.find((file) => file.size > MAX_FILE_SIZE);
    if (tooBig) return notify.warning("Tệp quá lớn", `"${tooBig.name}" vượt quá 10 MB.`);
    if (files.length + picked.length > MAX_FILES) return notify.warning("Quá nhiều tệp", `Mỗi lần nộp tối đa ${MAX_FILES} tệp.`);
    setFiles((current) => [...current, ...picked]);
  };

  const removeFile = (index) => setFiles((current) => current.filter((_, i) => i !== index));

  const close = () => {
    form.resetFields(EMPTY);
    setFiles([]);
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
    if (files.length === 0 && !values.linkUrl.trim()) {
      form.setErrors({ linkUrl: "Vui lòng đính kèm tệp hoặc dán link bài nộp." });
      return;
    }
    const body = new FormData();
    if (values.note.trim()) body.append("note", values.note.trim());
    if (values.linkUrl.trim()) body.append("linkUrl", values.linkUrl.trim());
    files.forEach((file) => body.append("files", file));

    setSubmitting(true);
    try {
      await requestApi.submit(groupId, request.requestId, body);
      await queryClient.invalidateQueries({ queryKey: requestKeys.all(groupId) });
      notify.success("Đã nộp bài, mentor sẽ nhận được thông báo.");
      close();
    } catch (error) {
      notifyError(error, "Nộp bài thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return { form, files, addFiles, removeFile, submitting, submit, close };
};
