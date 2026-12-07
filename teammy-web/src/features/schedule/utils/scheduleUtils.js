import dayjs from "dayjs";

export const MILESTONE_KINDS = {
  review: { label: "Review", tone: "blue" },
  defense: { label: "Bảo vệ", tone: "violet" },
};

export const MILESTONE_STATES = {
  past: { label: "Đã qua", tone: "neutral" },
  current: { label: "Đang diễn ra", tone: "green" },
  upcoming: { label: "Sắp tới", tone: "amber" },
};

/** Buổi trong số ngày này được nhắc ở trang chủ. */
export const UPCOMING_DAYS = 7;

/** Trạng thái mốc theo ngày hôm nay (giờ máy người xem); ngày dạng "YYYY-MM-DD". */
export const milestoneState = ({ startDate, endDate }, today = dayjs().format("YYYY-MM-DD")) =>
  endDate < today ? "past" : startDate > today ? "upcoming" : "current";

export const formatDate = (date) => dayjs(date).format("DD/MM/YYYY");

export const formatDateRange = ({ startDate, endDate }) =>
  startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} – ${formatDate(endDate)}`;

/** "08:00–09:30 · 15/03/2027" theo giờ máy người xem. */
export const formatSessionTime = ({ startUtc, endUtc }) =>
  `${dayjs(startUtc).format("HH:mm")}–${dayjs(endUtc).format("HH:mm")} · ${dayjs(startUtc).format("DD/MM/YYYY")}`;

export const sessionDay = (session) => dayjs(session.startUtc).format("YYYY-MM-DD");

/** Buổi chưa kết thúc và bắt đầu trong vòng days ngày tới. */
export const isUpcomingSession = (session, days = UPCOMING_DAYS) =>
  dayjs(session.endUtc).isAfter(dayjs()) && dayjs(session.startUtc).diff(dayjs(), "day", true) <= days;

/** Đổi ngày và giờ trong form (giờ máy) sang ISO UTC. */
export const toUtcIso = (date, time) => dayjs(`${date}T${time}`).toISOString();

export const toFormDate = (utc) => dayjs(utc).format("YYYY-MM-DD");
export const toFormTime = (utc) => dayjs(utc).format("HH:mm");

/** Gom danh sách theo khóa, giữ thứ tự xuất hiện. */
export const groupBy = (items, keyOf) =>
  items.reduce((map, item) => {
    const key = keyOf(item);
    map.set(key, [...(map.get(key) ?? []), item]);
    return map;
  }, new Map());
