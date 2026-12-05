import { useState } from "react";
import { startOfWeek } from "@/features/meetings/utils/meetingUtils";

/** Tuần đang xem của bảng lịch: weekStart (dayjs, thứ Hai 00:00) và iso (UTC) dùng làm khóa truy vấn. */
export const useWeek = () => {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  return {
    weekStart,
    iso: weekStart.toISOString(),
    prev: () => setWeekStart((w) => w.subtract(7, "day")),
    next: () => setWeekStart((w) => w.add(7, "day")),
    today: () => setWeekStart(startOfWeek(new Date())),
  };
};
