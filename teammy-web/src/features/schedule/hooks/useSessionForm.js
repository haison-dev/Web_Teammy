import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { mentorQueries } from "@/features/mentors/api/mentorQueries";
import { scheduleApi } from "@/features/schedule/api/scheduleApi";
import { showScheduleWarnings, toFormDate, toFormTime, toUtcIso } from "@/features/schedule/utils/scheduleUtils";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState } from "@/shared/hooks/useFormState";
import { notifyError } from "@/shared/utils/notifyError";

const NONE = [];

/**
 * Xếp (session = null) hoặc sửa một buổi trong mốc. Buổi review chọn từ 1 giảng viên trở lên;
 * buổi bảo vệ cho phép để trống giờ khi trường chưa công bố.
 */
export const useSessionForm = ({ milestone, session, groupId = "", onSaved }) => {
  const isReview = milestone.kind === "review";
  const today = toFormDate();
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const directory = useQuery({ ...mentorQueries.directory(), enabled: isReview });

  const form = useFormState({
    initialValues: session
      ? {
          groupId: session.groupId, date: toFormDate(session.startUtc),
          startTime: session.isTimeTbd ? "" : toFormTime(session.startUtc), endTime: session.isTimeTbd ? "" : toFormTime(session.endUtc),
          room: session.room, note: session.note ?? "", lecturerIds: session.lecturers.map((l) => l.userId),
        }
      : { groupId, date: milestone.startDate < today ? today : milestone.startDate,
          startTime: isReview ? "08:00" : "", endTime: isReview ? "09:00" : "", room: "", note: "", lecturerIds: [] },
    rules: {
      groupId: [{ required: true, message: "Vui lòng chọn nhóm." }],
      date: [{
        required: true, message: "Vui lòng chọn ngày.",
      }, {
        validator: (value) => (value && (value < milestone.startDate || value > milestone.endDate) ? "Ngày phải nằm trong thời gian của mốc." : undefined),
      }],
      startTime: [{ validator: (value, values) => !value && (isReview || values.endTime) ? "Vui lòng chọn giờ bắt đầu." : undefined }],
      endTime: [
        { validator: (value, values) => !value && (isReview || values.startTime) ? "Vui lòng chọn giờ kết thúc." : undefined },
        { validator: (value, { date, startTime }) => value && startTime && date
            && toUtcIso(date, value, true) <= toUtcIso(date, startTime) ? "Giờ kết thúc phải sau giờ bắt đầu." : undefined },
      ],
      room: [{ required: true, whitespace: true, message: "Vui lòng nhập phòng hoặc địa điểm." }, { max: 100 }],
      note: [{ max: 500 }],
      lecturerIds: isReview ? [{ required: true, message: "Buổi review cần ít nhất 1 giảng viên." }] : [],
    },
  });

  const keyword = search.trim().toLowerCase();
  const lecturers = (directory.data?.mentors ?? NONE)
    .map((m) => ({ userId: m.mentorId, displayName: m.displayName, detail: [m.academicTitle, m.department].filter(Boolean).join(" · ") }))
    .filter((l) => !keyword || l.displayName.toLowerCase().includes(keyword) || form.values.lecturerIds.includes(l.userId));

  const toggleLecturer = (userId) => {
    const current = form.values.lecturerIds;
    form.setFieldValue("lecturerIds", current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId]);
  };

  const submit = async (event) => {
    event?.preventDefault();
    try {
      const values = await form.validateFields();
      setSaving(true);
      const body = {
        groupId: values.groupId,
        date: values.date,
        startUtc: values.startTime ? toUtcIso(values.date, values.startTime) : null,
        endUtc: values.endTime ? toUtcIso(values.date, values.endTime, true) : null,
        room: values.room.trim(),
        note: values.note.trim() || null,
        lecturerIds: isReview ? values.lecturerIds : [],
      };
      const { data } = session ? await scheduleApi.updateSession(session.sessionId, body) : await scheduleApi.createSession(milestone.milestoneId, body);
      notify.success(session ? "Đã cập nhật buổi." : "Đã xếp buổi.");
      showScheduleWarnings("Lưu ý về buổi vừa lưu", data?.warnings);
      await onSaved?.();
    } catch (error) {
      notifyError(error, "Không lưu được buổi.");
    } finally {
      setSaving(false);
    }
  };

  return {
    form, saving, submit, isReview, search, setSearch, lecturers, toggleLecturer,
    lecturersLoading: isReview && directory.isPending,
  };
};
