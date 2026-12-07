import { useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
import { scheduleQueries } from "@/features/schedule/api/scheduleQueries";
import { isUpcomingSession, milestoneState, sessionDay } from "@/features/schedule/utils/scheduleUtils";
import { getErrorMessage } from "@/shared/api/apiError";

const NONE = [];

/**
 * Lịch đồ án của người dùng trong học kỳ đang chạy: các mốc kèm trạng thái và các buổi liên quan
 * (buổi của nhóm mình, buổi review mình tham gia, ngày bảo vệ của nhóm mình hướng dẫn).
 * Tự làm mới mỗi phút để đếm ngược và lịch đổi phòng cập nhật mà không cần tải lại trang.
 */
export const useMySchedule = () => {
  const query = useQuery({ ...scheduleQueries.mine(), refetchInterval: 60_000 });
  const [milestoneId, setMilestoneId] = useState("");
  const [day, setDay] = useState("");

  const milestones = query.data?.milestones ?? NONE;
  const sessions = query.data?.sessions ?? NONE;
  const today = dayjs().format("YYYY-MM-DD");
  const upcoming = sessions.filter((s) => dayjs(s.endUtc).isAfter(dayjs()));

  return {
    loading: query.isPending,
    error: query.error ? getErrorMessage(query.error, "Không tải được lịch đồ án.") : "",
    hasSemester: Boolean(query.data?.semesterId),
    milestones: milestones.map((m) => ({ ...m, state: milestoneState(m, today) })),
    sessions: sessions.filter((s) => (!milestoneId || s.milestoneId === milestoneId) && (!day || sessionDay(s) === day)),
    totalSessions: sessions.length,
    nextSession: upcoming[0] ?? null,
    soonSessions: upcoming.filter((s) => isUpcomingSession(s)),
    milestoneId,
    setMilestoneId,
    day,
    setDay,
    clearFilters: () => {
      setMilestoneId("");
      setDay("");
    },
  };
};
