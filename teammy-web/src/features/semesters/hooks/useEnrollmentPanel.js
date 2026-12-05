import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { semesterKeys, semesterQueries } from "@/features/semesters/api/semesterQueries";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

// Số sinh viên tối đa thêm vào học kỳ trong một lần (khớp giới hạn của API).
export const MAX_ENROLL_BATCH = 100;

// Chọn sinh viên đã có tài khoản và thêm vào học kỳ.
export function useEnrollmentPanel(semesterId) {
  const client = useQueryClient();
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState({});
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const candidates = useQuery(semesterQueries.candidates(semesterId, keyword));
  const people = Object.values(selected);

  const toggle = (student) => setSelected((previous) => {
    const next = { ...previous };
    if (next[student.userId]) delete next[student.userId];
    else next[student.userId] = student;
    return next;
  });

  const search = (event) => {
    event.preventDefault();
    setKeyword(input.trim());
  };

  const enroll = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await semesterApi.enrollStudents(semesterId, { userIds: people.map((student) => student.userId), reason });
      await Promise.all([semesterKeys.all(), groupKeys.lists()].map((queryKey) => client.invalidateQueries({ queryKey })));
      setSelected({});
      setReason("");
      notify.success(`Đã thêm ${data} sinh viên vào học kỳ.`);
    } catch (error) {
      notifyError(error, "Không thể thêm sinh viên.");
    } finally {
      setSaving(false);
    }
  };

  return { input, setInput, search, candidates, selected, people, toggle, reason, setReason, saving, enroll };
}
