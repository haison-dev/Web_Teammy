import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { meetingApi } from "@/features/meetings/api/meetingApi";
import { meetingKeys, meetingQueries } from "@/features/meetings/api/meetingQueries";
import { useMeetingActions } from "@/features/meetings/hooks/useMeetingActions";
import { useWeek } from "@/features/meetings/hooks/useWeek";
import { isActiveMeeting } from "@/features/meetings/utils/meetingUtils";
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

  const cellFor = (time) => {
    const ms = time.valueOf();
    const meeting = meetingAt.get(ms);
    if (meeting) return { tone: meeting.status === "pending" ? "pending" : "confirmed", label: meeting.groupName, title: meeting.topic };
    const on = selected.has(ms);
    return { tone: on ? "free" : "off", label: on ? "Rảnh" : "", disabled: ms <= Date.now(), onClick: () => toggle(ms) };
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

  return {
    week: { ...week, prev: () => changeWeek(week.prev), next: () => changeWeek(week.next), today: () => changeWeek(week.today) },
    loading: isLoading,
    meetings,
    upcoming,
    pendingCount: meetings.filter((m) => m.status === "pending").length,
    freeCount: selected.size,
    cellFor,
    dirty,
    discard: () => setDraft(null),
    saving,
    save,
    actions,
  };
};
