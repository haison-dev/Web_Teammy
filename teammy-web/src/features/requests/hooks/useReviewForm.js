import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { requestApi } from "@/features/requests/api/requestApi";
import { requestKeys } from "@/features/requests/api/requestQueries";
import { useFormState } from "@/shared/hooks/useFormState";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const EMPTY = { decision: "", comment: "", rating: 0 };

/** Form mentor duyệt một lần nộp: Đạt hoặc Cần sửa (bắt buộc ghi rõ cần sửa gì), có thể chấm sao. */
export const useReviewForm = ({ groupId, request, submission, onDone }) => {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);
  const form = useFormState({
    initialValues: EMPTY,
    rules: {
      decision: [{ required: true, message: "Vui lòng chọn kết quả duyệt." }],
      comment: [
        { max: 4000, message: "Nhận xét tối đa 4000 ký tự." },
        { validator: (value, values) => (values.decision === "changes_requested" && !value.trim() ? "Vui lòng ghi rõ điều nhóm cần sửa." : undefined) },
      ],
    },
  });

  const close = () => {
    form.resetFields(EMPTY);
    setHoverRating(0);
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
    if (!submission) return;
    setSubmitting(true);
    try {
      await requestApi.review(groupId, request.requestId, submission.submissionId, {
        decision: values.decision,
        comment: values.comment.trim() || undefined,
        rating: values.rating > 0 ? values.rating : undefined,
      });
      await queryClient.invalidateQueries({ queryKey: requestKeys.all(groupId) });
      notify.success(values.decision === "approved" ? "Đã duyệt đạt." : "Đã yêu cầu nhóm sửa và nộp lại.");
      close();
    } catch (error) {
      notifyError(error, "Duyệt bài thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    form,
    submitting,
    submit,
    close,
    displayRating: hoverRating || form.values.rating,
    setRating: (value) => form.setFieldValue("rating", form.values.rating === value ? 0 : value),
    setHoverRating,
  };
};
