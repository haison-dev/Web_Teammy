import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { meetingQueries } from "@/features/meetings/api/meetingQueries";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useMeetingActions } from "@/features/meetings/hooks/useMeetingActions";
import { useWeek } from "@/features/meetings/hooks/useWeek";
import { isActiveMeeting } from "@/features/meetings/utils/meetingUtils";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notifyError } from "@/shared/utils/notifyError";

const NONE = [];
const startMs = (iso) => new Date(iso).getTime();

/**
 * Trang đặt lịch hẹn với mentor (nhóm): xem bảng tuần của mentor, chọn ô còn trống để đặt.
 * Chỉ trưởng nhóm đặt và hủy được; thành viên khác xem được lịch của nhóm. Giờ nhóm khác đã đặt chỉ hiện "Đã kín".
 */
export const useBookMentor = () => {
  const { mentorId } = useParams();
  const week = useWeek();
  const { data, isLoading, error } = useQuery(meetingQueries.week(mentorId, week.iso));
  useQueryError(error, (e) => notifyError(e, "Không thể tải lịch của mentor."));
  const membership = useQuery(groupQueries.membership()).data;
  const actions = useMeetingActions();
  const upcoming = useQuery(meetingQueries.upcoming()).data ?? NONE;

  const meetings = data?.meetings ?? NONE;
  const canBook = data?.viewerRole === "group" && membership?.status === "leader";
  const slotAt = useMemo(() => new Map((data?.slots ?? NONE).map((s) => [startMs(s.startUtc), s])), [data]);
  const meetingAt = useMemo(() => new Map(meetings.filter(isActiveMeeting).map((m) => [startMs(m.startUtc), m])), [meetings]);

  const cellFor = (time) => {
    const ms = time.valueOf();
    const slot = slotAt.get(ms);
    if (!slot) return { tone: "off", label: "", disabled: true, title: "Mentor không nhận lịch giờ này" };
    if (slot.state === "mine") {
      const meeting = meetingAt.get(ms);
      return { tone: meeting?.status === "confirmed" ? "confirmed" : "pending", label: "Nhóm bạn", title: meeting?.topic };
    }
    if (slot.state === "booked") return { tone: "booked", label: "Đã kín", disabled: true };
    const bookable = canBook && ms > Date.now();
    return {
      tone: "free",
      label: "Rảnh",
      disabled: !bookable,
      title: ms <= Date.now() ? "Giờ này đã qua" : canBook ? (actions.rescheduling ? "Bấm để dời lịch về giờ này" : "Bấm để đặt lịch") : "Chỉ trưởng nhóm được đặt lịch",
      onClick: () => (actions.rescheduling ? actions.moveTo(slot.startUtc) : actions.openCreate(slot.startUtc)),
    };
  };

  return {
    week,
    loading: isLoading,
    mentorId,
    mentorName: data?.mentorName,
    viewerRole: data?.viewerRole,
    groupId: data?.viewerGroupId,
    canBook,
    meetings,
    upcoming,
    // Quay về nhóm của mình; người xem hộ (không thuộc nhóm) quay về danh sách mentor.
    backPath: data?.viewerGroupId ? `/my-group/${data.viewerGroupId}` : "/mentors",
    backLabel: data?.viewerGroupId ? "Về nhóm" : "Danh sách mentor",
    cellFor,
    actions,
    submit: () => actions.submit({ groupId: data?.viewerGroupId, mentorId }),
  };
};
