import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { meetingApi } from "@/features/meetings/api/meetingApi";
import { meetingKeys, meetingQueries } from "@/features/meetings/api/meetingQueries";
import { useMeetingActions } from "@/features/meetings/hooks/useMeetingActions";
import { useWeek } from "@/features/meetings/hooks/useWeek";
import { HOURS, isActiveMeeting } from "@/features/meetings/utils/meetingUtils";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const NONE = [];
const startMs = (iso) => new Date(iso).getTime();

/**
 * Trang Lịch hẹn của mentor: bấm vào ô trên bảng tuần để đánh dấu giờ rảnh, bấm Lưu để gửi cả tuần,
 * xác nhận hoặc từ chối yêu cầu của nhóm. Giờ đã có lịch hẹn không bỏ đánh dấu được (backend cũng chặn).
 */
export const useMentorSchedule = () => {
  const queryClient = useQueryClient();
  const mentorId = useAuthStore((s) => s.userInfo?.userId);
  const week = useWeek();
  const { data, isLoading, error } = useQuery(meetingQueries.week(mentorId, week.iso));
  useQueryError(error, (e) => notifyError(e, "Không thể tải lịch hẹn."));
  const actions = useMeetingActions();
  const upcoming = useQuery(meetingQueries.upcoming()).data ?? NONE;
  const [draft, setDraft] = useState(null); // null: chưa chỉnh gì so với dữ liệu trên server
  const [saving, setSaving] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [repeatWeeks, setRepeatWeeks] = useState(4);
  const [repeating, setRepeating] = useState(false);

  const meetings = data?.meetings ?? NONE;
  const serverSet = useMemo(() => new Set((data?.slots ?? NONE).map((s) => startMs(s.startUtc))), [data]);
  const selected = draft ?? serverSet;
  const meetingAt = useMemo(() => new Map(meetings.filter(isActiveMeeting).map((m) => [startMs(m.startUtc), m])), [meetings]);
  const dirty = draft !== null;

  const toggle = (ms) => {
    const next = new Set(selected);
    if (!next.delete(ms)) next.add(ms);
    setDraft(next);
  };

  // Bấm tên ngày: chọn đủ các giờ còn lại của ngày, hoặc bỏ cả ngày nếu đã chọn đủ. Giờ đã có lịch hẹn được giữ nguyên.
  const toggleDay = (day) => {
    const cells = HOURS.map((hour) => day.hour(hour).valueOf()).filter((ms) => ms > Date.now() && !meetingAt.has(ms));
    if (cells.length === 0) return;
    const next = new Set(selected);
    const allOn = cells.every((ms) => next.has(ms));
    cells.forEach((ms) => (allOn ? next.delete(ms) : next.add(ms)));
    setDraft(next);
  };

  const cellFor = (time) => {
    const ms = time.valueOf();
    const meeting = meetingAt.get(ms);
    if (meeting) return { tone: meeting.status === "pending" ? "pending" : "confirmed", label: meeting.groupName, title: meeting.topic };
    const past = ms <= Date.now();
    // Đang dời lịch: chỉ ô rảnh đã lưu trên server mới chọn được làm giờ mới.
    if (actions.rescheduling) {
      const live = serverSet.has(ms);
      return {
        tone: live ? "free" : "off",
        label: live ? "Rảnh" : "",
        disabled: past || !live,
        title: live ? "Bấm để dời lịch về giờ này" : undefined,
        onClick: () => actions.moveTo(new Date(ms).toISOString()),
      };
    }
    const on = selected.has(ms);
    return { tone: on ? "free" : "off", label: on ? "Rảnh" : "", disabled: past, onClick: () => toggle(ms) };
  };

  const changeWeek = async (move) => {
    if (dirty && !(await confirm({ title: "Bỏ thay đổi chưa lưu?", content: "Giờ rảnh bạn vừa chọn trong tuần này chưa được lưu.", okText: "Bỏ thay đổi", cancelText: "Ở lại", danger: true }))) return;
    setDraft(null);
    move();
  };

  const save = async () => {
    setSaving(true);
    try {
      await meetingApi.saveAvailability({ weekStart: week.iso, slots: [...selected].map((ms) => new Date(ms).toISOString()) });
      await queryClient.invalidateQueries({ queryKey: meetingKeys.all() });
      setDraft(null);
      notify.success("Đã lưu giờ rảnh của tuần này.");
    } catch (e) {
      notifyError(e, "Không thể lưu giờ rảnh.");
    } finally {
      setSaving(false);
    }
  };

  const submitRepeat = async () => {
    setRepeating(true);
    try {
      const { count } = (await meetingApi.repeatAvailability({ weekStart: week.iso, weeks: repeatWeeks })).data;
      await queryClient.invalidateQueries({ queryKey: meetingKeys.all() });
      setRepeatOpen(false);
      notify.success(count > 0 ? `Đã thêm ${count} giờ rảnh vào ${repeatWeeks} tuần sau.` : "Các tuần sau đã có đủ những giờ rảnh này.");
    } catch (e) {
      notifyError(e, "Không thể lặp lại giờ rảnh.");
    } finally {
      setRepeating(false);
    }
  };

  return {
    week: { ...week, prev: () => changeWeek(week.prev), next: () => changeWeek(week.next), today: () => changeWeek(week.today) },
    loading: isLoading,
    meetings,
    upcoming,
    pendingCount: meetings.filter((m) => m.status === "pending").length,
    freeCount: selected.size,
    cellFor,
    toggleDay,
    // Chỉ lặp lại được giờ rảnh đã lưu; có thay đổi chưa lưu thì phải lưu trước.
    canRepeat: !dirty && serverSet.size > 0,
    openRepeat: () => setRepeatOpen(true),
    repeat: { open: repeatOpen, weeks: repeatWeeks, setWeeks: setRepeatWeeks, saving: repeating, submit: submitRepeat, close: () => setRepeatOpen(false) },
    dirty,
    discard: () => setDraft(null),
    saving,
    save,
    actions,
  };
};
