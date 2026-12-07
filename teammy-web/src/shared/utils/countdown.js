import dayjs from "dayjs";

/** Còn bao lâu tới giờ bắt đầu: "Còn 20 phút", "Hôm nay, còn 3 giờ", "Ngày mai", "Còn 4 ngày". */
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
