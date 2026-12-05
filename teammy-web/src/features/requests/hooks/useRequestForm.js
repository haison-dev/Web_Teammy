import dayjs from "dayjs";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { requestApi } from "@/features/requests/api/requestApi";
import { requestKeys } from "@/features/requests/api/requestQueries";
import { useFormState } from "@/shared/hooks/useFormState";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const EMPTY = { title: "", description: "", dueDate: "" };

/** Form mentor giao yêu cầu mới: tiêu đề, mô tả, hạn nộp (ngày, tính đến hết ngày đó). */
export const useRequestForm = ({ groupId, onDone }) => {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const form = useFormState({
    initialValues: EMPTY,
    rules: {
      title: [{ required: true, whitespace: true, message: "Vui lòng nhập tiêu đề yêu cầu." }, { max: 200, message: "Tiêu đề tối đa 200 ký tự." }],
      description: [{ max: 4000, message: "Mô tả tối đa 4000 ký tự." }],
      dueDate: [{ validator: (value) => (value && dayjs(value).endOf("day").isBefore(dayjs()) ? "Hạn nộp phải từ hôm nay trở đi." : undefined) }],
    },
  });

  const close = () => {
    form.resetFields(EMPTY);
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
    setSubmitting(true);
    try {
      await requestApi.create(groupId, {
        title: values.title.trim(),
        description: values.description.trim() || undefined,
        dueAt: values.dueDate ? dayjs(values.dueDate).endOf("day").toISOString() : undefined,
      });
      await queryClient.invalidateQueries({ queryKey: requestKeys.all(groupId) });
      notify.success("Đã giao yêu cầu cho nhóm.");
      close();
    } catch (error) {
      notifyError(error, "Giao yêu cầu thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return { form, submitting, submit, close };
};
