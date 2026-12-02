import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useFormState } from "@/shared/hooks/useFormState";
import logger from "@/shared/utils/logger";
import { getFeedbackId } from "@/features/feedback/utils/feedbackUtils";

const EMPTY = { summary: "", category: undefined, rating: 0, details: "", blockers: "", nextSteps: "" };

/**
 * Form gửi hoặc sửa phản hồi của mentor. Trường: summary, category, rating (1-5 sao), details, blockers, nextSteps.
 * hoverRating dùng để hiển thị sao khi rê chuột. onSubmit ném lỗi thì form giữ nguyên.
 */
export const useFeedbackForm = ({ open, initialValues = null, onSubmit, onClose }) => {
  const { t } = useTranslation();
  const [hoverRating, setHoverRating] = useState(0);
  const required = [{ required: true, message: t("required") || "Required" }];
  const form = useFormState({
    initialValues: EMPTY,
    rules: {
      summary: [{ required: true, message: t("feedbackSummaryRequired") || "Please enter feedback summary" }],
      category: required,
      rating: [{ validator: (value) => (!value ? t("required") || "Required" : undefined) }],
      details: required,
      blockers: required,
      nextSteps: required,
    },
  });

  useEffect(() => {
    if (!open) return;
    form.resetFields(initialValues ? { ...EMPTY, ...initialValues, rating: initialValues.rating || 0 } : EMPTY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialValues]);

  const close = () => {
    form.resetFields(EMPTY);
    setHoverRating(0);
    onClose?.();
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    try {
      const values = await form.validateFields();
      await onSubmit?.({ ...values, rating: values.rating > 0 ? values.rating : undefined });
      close();
    } catch {
      // Lỗi kiểm tra đã hiện tại ô nhập; lỗi API đã được thông báo.
    }
  };

  return {
    form,
    rating: form.values.rating,
    displayRating: hoverRating || form.values.rating,
    setRating: (value) => form.setFieldValue("rating", value),
    setHoverRating,
    close,
    submit,
  };
};

/** Form nhóm cập nhật trạng thái một phản hồi: { status, note }. */
export const useFeedbackStatusForm = ({ feedback, onUpdateStatus }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const form = useFormState({
    initialValues: { status: undefined, note: "" },
    rules: {
      status: [{ required: true, message: t("pleaseSelectStatus") || "Please select status" }],
      note: [{ required: true, message: t("required") || "Required" }],
    },
  });

  const submit = async () => {
    const feedbackId = getFeedbackId(feedback);
    if (!feedbackId) {
      logger.error("Feedback ID is missing. Feedback object:", feedback);
      return;
    }
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    setSubmitting(true);
    try {
      await onUpdateStatus?.(feedbackId, values);
      setOpen(false);
      form.resetFields();
    } catch {
      // Lỗi đã được thông báo ở useFeedbackTab.
    } finally {
      setSubmitting(false);
    }
  };

  return { open, openForm: () => setOpen(true), close: () => setOpen(false), form, submitting, submit };
};
