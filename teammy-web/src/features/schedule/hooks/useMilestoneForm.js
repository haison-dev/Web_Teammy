import { useState } from "react";
import { scheduleApi } from "@/features/schedule/api/scheduleApi";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState } from "@/shared/hooks/useFormState";
import { notifyError } from "@/shared/utils/notifyError";

const RULES = {
  name: [{ required: true, whitespace: true, message: "Vui lòng nhập tên mốc." }, { max: 200 }],
  kind: [{ required: true, message: "Vui lòng chọn loại mốc." }],
  sortOrder: [{ required: true, message: "Vui lòng nhập thứ tự." }],
  description: [{ max: 1000 }],
  startDate: [{ required: true, message: "Vui lòng chọn ngày bắt đầu." }],
  endDate: [
    { required: true, message: "Vui lòng chọn ngày kết thúc." },
    { validator: (value, values) => (value && values.startDate && value < values.startDate ? "Ngày kết thúc phải từ ngày bắt đầu trở đi." : undefined) },
  ],
};

/** Thêm (milestone = null) hoặc sửa một mốc của học kỳ. nextOrder: thứ tự gợi ý cho mốc mới. */
export const useMilestoneForm = ({ semesterId, milestone, nextOrder = 1, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const form = useFormState({
    initialValues: milestone
      ? { name: milestone.name, kind: milestone.kind, sortOrder: milestone.sortOrder, description: milestone.description ?? "", startDate: milestone.startDate, endDate: milestone.endDate }
      : { name: "", kind: "review", sortOrder: nextOrder, description: "", startDate: "", endDate: "" },
    rules: RULES,
  });

  const submit = async (event) => {
    event?.preventDefault();
    try {
      const values = await form.validateFields();
      setSaving(true);
      const body = { ...values, sortOrder: Number(values.sortOrder), description: values.description.trim() || null };
      if (milestone) await scheduleApi.updateMilestone(milestone.milestoneId, body);
      else await scheduleApi.createMilestone(semesterId, body);
      notify.success(milestone ? "Đã cập nhật mốc." : "Đã thêm mốc.");
      await onSaved?.();
    } catch (error) {
      notifyError(error, "Không lưu được mốc.");
    } finally {
      setSaving(false);
    }
  };

  // Mốc đã có buổi thì không đổi loại được (backend cũng chặn).
  return { form, saving, submit, kindLocked: Boolean(milestone?.sessionCount) };
};
