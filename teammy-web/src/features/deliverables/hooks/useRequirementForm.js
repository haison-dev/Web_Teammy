import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { deliverableApi } from "@/features/deliverables/api/deliverableApi";
import { invalidateDeliverables } from "@/features/deliverables/api/deliverableQueries";
import { toLocalInput, toUtcIso } from "@/features/deliverables/utils/deliverableUtils";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState } from "@/shared/hooks/useFormState";
import { notifyError } from "@/shared/utils/notifyError";

const RULES = {
  name: [{ required: true, whitespace: true, message: "Vui lòng nhập tên yêu cầu." }, { max: 200, message: "Tên tối đa 200 ký tự." }],
  kind: [{ required: true, message: "Vui lòng chọn loại bài nộp." }],
  dueLocal: [{ required: true, message: "Vui lòng chọn hạn nộp." }],
  sortOrder: [{ required: true, message: "Vui lòng nhập thứ tự." }],
  description: [{ max: 1000, message: "Mô tả tối đa 1000 ký tự." }],
};

/** Thêm (requirement = null) hoặc sửa một yêu cầu nộp của mốc. nextOrder: thứ tự gợi ý cho yêu cầu mới. */
export const useRequirementForm = ({ milestone, requirement, nextOrder = 1, onSaved }) => {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const form = useFormState({
    initialValues: requirement
      ? { name: requirement.name, kind: requirement.kind, description: requirement.description ?? "", dueLocal: toLocalInput(requirement.dueUtc), allowResubmit: requirement.allowResubmit, sortOrder: requirement.sortOrder }
      : { name: "", kind: "file", description: "", dueLocal: "", allowResubmit: true, sortOrder: nextOrder },
    rules: RULES,
  });

  const submit = async (event) => {
    event?.preventDefault();
    try {
      const { dueLocal, ...values } = await form.validateFields();
      setSaving(true);
      const body = { ...values, sortOrder: Number(values.sortOrder), description: values.description.trim() || null, dueUtc: toUtcIso(dueLocal) };
      if (requirement) await deliverableApi.updateRequirement(requirement.requirementId, body);
      else await deliverableApi.createRequirement(milestone.milestoneId, body);
      await invalidateDeliverables(queryClient);
      notify.success(requirement ? "Đã cập nhật yêu cầu." : "Đã thêm yêu cầu.");
      onSaved?.();
    } catch (error) {
      notifyError(error, "Không lưu được yêu cầu.");
    } finally {
      setSaving(false);
    }
  };

  // Đã có bài nộp thì không đổi loại được (backend cũng chặn).
  return { form, saving, submit, kindLocked: (requirement?.submissionCount ?? 0) > 0 };
};
