import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import { showDialog } from "@/shared/feedback/feedbackStore";
import { countdownLabel } from "@/shared/utils/countdown";

dayjs.extend(utc);

const schoolTime = (value) => dayjs.utc(value).utcOffset(7 * 60);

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

export const milestoneState = ({ startDate, endDate }, today = toFormDate()) =>
  endDate < today ? "past" : startDate > today ? "upcoming" : "current";

export const formatDate = (date) => dayjs(date).format("DD/MM/YYYY");

export const formatDateRange = ({ startDate, endDate }) =>
  startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} – ${formatDate(endDate)}`;

export const formatSessionTime = ({ startUtc, endUtc, isTimeTbd }, useSchoolTime = false) => {
  if (isTimeTbd) return schoolTime(startUtc).format("DD/MM/YYYY");
  const clock = useSchoolTime ? schoolTime : dayjs;
  return `${clock(startUtc).format("HH:mm")}–${clock(endUtc).format("HH:mm")} · ${clock(startUtc).format("DD/MM/YYYY")}`;
};

export const sessionDay = ({ startUtc, isTimeTbd }) =>
  (isTimeTbd ? schoolTime(startUtc) : dayjs(startUtc)).format("YYYY-MM-DD");

export const sessionStatusLabel = ({ startUtc, isTimeTbd }) => isTimeTbd ? "Chưa công bố giờ" : countdownLabel(startUtc);

export const showScheduleWarnings = (title, warnings) => {
  if (warnings?.length) showDialog({ title, content: warnings.join("\n") });
};

/** Buổi chưa kết thúc và bắt đầu trong vòng days ngày tới. */
export const isUpcomingSession = (session, days = UPCOMING_DAYS) =>
  dayjs(session.endUtc).isAfter(dayjs()) && dayjs(session.startUtc).diff(dayjs(), "day", true) <= days;

export const toUtcIso = (date, time, endOfDay = false) => {
  const instant = dayjs.utc(`${date}T${time}+07:00`);
  return (endOfDay && /^00:00(?::00)?$/.test(time) ? instant.add(1, "day") : instant).toISOString();
};

export const toFormDate = (value) => schoolTime(value).format("YYYY-MM-DD");
export const toFormTime = (value) => schoolTime(value).format("HH:mm:ss");

/** Gom danh sách theo khóa, giữ thứ tự xuất hiện. */
export const groupBy = (items, keyOf) => {
  const map = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
};
