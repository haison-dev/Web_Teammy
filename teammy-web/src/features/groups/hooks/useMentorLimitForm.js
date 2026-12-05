import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { semesterKeys } from "@/features/semesters/api/semesterQueries";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { mentorKeys } from "@/features/mentors/api/mentorQueries";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

// Chỉnh số nhóm tối đa mỗi mentor được hướng dẫn trong một học kỳ.
export function useMentorLimitForm(semesterId, limit) {
  const client = useQueryClient();
  const [value, setValue] = useState(String(limit));
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await semesterApi.updateMentorLimit(semesterId, Number(value));
      await Promise.all([groupKeys.lists(), semesterKeys.all(), mentorKeys.all()].map((queryKey) => client.invalidateQueries({ queryKey })));
      notify.success("Đã cập nhật giới hạn số nhóm của mentor.");
    } catch (error) {
      notifyError(error, "Không cập nhật được giới hạn.");
    } finally {
      setSaving(false);
    }
  };

  return { value, setValue, saving, submit, unchanged: Number(value) === limit };
}
