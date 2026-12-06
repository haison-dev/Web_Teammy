import dayjs from "dayjs";

// Khung giờ hiển thị trên bảng lịch: mỗi ô là 1 giờ, ô cuối là 19:00–20:00.
export const FIRST_HOUR = 7;
export const LAST_HOUR = 19;
export const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);
export const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
export const MAX_REPEAT_WEEKS = 12;

export const MEETING_TYPES = { in_person: "Trực tiếp", online: "Trực tuyến" };
export const MEETING_STATUS = {
  pending: { label: "Chờ xác nhận", tone: "amber" },
  confirmed: { label: "Đã xác nhận", tone: "green" },
  rejected: { label: "Đã từ chối", tone: "rose" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
  // Không có trong backend: suy ra từ lịch còn hiệu lực nhưng đã quá giờ kết thúc.
  completed: { label: "Đã xong", tone: "blue" },
  expired: { label: "Quá hạn", tone: "neutral" },
};

export const isActiveMeeting = (meeting) => meeting.status === "pending" || meeting.status === "confirmed";

/** Lịch đã qua giờ kết thúc: đã xác nhận thì "xong", chưa được xác nhận thì "quá hạn". */
export const effectiveStatus = (meeting) => {
  if (!isActiveMeeting(meeting) || new Date(meeting.endUtc) > Date.now()) return meeting.status;
  return meeting.status === "confirmed" ? "completed" : "expired";
};

/** Thứ Hai 00:00 (giờ máy) của tuần chứa date. */
export const startOfWeek = (date) => {
  const day = dayjs(date);
  return day.subtract((day.day() + 6) % 7, "day").startOf("day");
};

/** "08:00–09:00 · T2, 07/12" */
export const formatMeetingTime = (meeting) => {
  const start = dayjs(meeting.startUtc);
  return `${start.format("HH:mm")}–${dayjs(meeting.endUtc).format("HH:mm")} · ${WEEKDAYS[(start.day() + 6) % 7]}, ${start.format("DD/MM")}`;
};

export const formatSlot = (startUtc) => {
  const start = dayjs(startUtc);
  return `${start.format("HH:mm")}–${start.add(1, "hour").format("HH:mm")}, ${start.format("DD/MM/YYYY")}`;
};

/** Còn bao lâu tới giờ hẹn: "Còn 20 phút", "Hôm nay, còn 3 giờ", "Ngày mai", "Còn 4 ngày". */
export const countdownLabel = (startUtc) => {
  const start = dayjs(startUtc);
  const now = dayjs();
  const minutes = start.diff(now, "minute");
  if (minutes <= 0) return "Đang diễn ra";
  if (minutes < 60) return `Còn ${minutes} phút`;
  if (start.isSame(now, "day")) return `Hôm nay, còn ${Math.floor(minutes / 60)} giờ`;
  const days = start.startOf("day").diff(now.startOf("day"), "day");
  return days === 1 ? "Ngày mai" : `Còn ${days} ngày`;
};

/** Trong vòng 24 giờ tới thì nhấn mạnh. */
export const isSoon = (meeting) => dayjs(meeting.startUtc).diff(dayjs(), "hour", true) < 24;
