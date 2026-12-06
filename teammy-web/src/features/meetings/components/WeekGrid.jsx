import dayjs from "dayjs";
import { HOURS, WEEKDAYS } from "@/features/meetings/utils/meetingUtils";

// Bảng lịch tuần: hàng là giờ, cột là thứ. Mỗi ô lấy mô tả từ cellFor(time) ở hook:
// { tone: free | off | booked | pending | confirmed, label?, title?, disabled?, onClick? }.
// onDayClick(day) (không bắt buộc): bấm tên ngày để chọn hoặc bỏ cả ngày.
const TONES = {
  free: "bg-emerald-100 text-emerald-800 enabled:hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200",
  off: "bg-sunken text-ink-faint enabled:hover:bg-line",
  booked: "bg-line text-ink-faint",
  pending: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  confirmed: "bg-brand-500 text-white",
};

const LEGEND = [
  ["free", "Rảnh"],
  ["booked", "Đã kín"],
  ["pending", "Chờ xác nhận"],
  ["confirmed", "Đã xác nhận"],
  ["off", "Ngoài giờ nhận họp"],
];

export default function WeekGrid({ weekStart, cellFor, onDayClick }) {
  const days = WEEKDAYS.map((_, i) => weekStart.add(i, "day"));
  const today = dayjs();

  return (
    <div>
      <div className="card-raised overflow-x-auto">
        <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-1 p-2 text-xs">
          <thead>
            <tr>
              <th className="w-14" />
              {days.map((day, i) => (
                <th key={i} className={`rounded-lg py-1.5 font-semibold ${day.isSame(today, "day") ? "bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200" : "text-ink-soft"}`}>
                  {onDayClick ? (
                    <button type="button" title="Chọn hoặc bỏ cả ngày" onClick={() => onDayClick(day)} className="w-full rounded-lg hover:bg-black/5 dark:hover:bg-white/10">
                      {WEEKDAYS[i]} <span className="font-normal">{day.format("DD/MM")}</span>
                    </button>
                  ) : (
                    <>{WEEKDAYS[i]} <span className="font-normal">{day.format("DD/MM")}</span></>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HOURS.map((hour) => (
              <tr key={hour}>
                <th className="pr-1 text-right font-medium text-ink-faint">{String(hour).padStart(2, "0")}:00</th>
                {days.map((day) => {
                  const time = day.hour(hour);
                  const cell = cellFor(time);
                  const inactive = cell.disabled || !cell.onClick;
                  return (
                    <td key={time.valueOf()}>
                      <button
                        type="button"
                        title={cell.title}
                        disabled={inactive}
                        onClick={cell.onClick}
                        className={`h-9 w-full truncate rounded-lg px-1 font-medium transition ${TONES[cell.tone] || TONES.off} ${cell.disabled && !cell.label ? "cursor-not-allowed opacity-50" : cell.disabled ? "cursor-not-allowed opacity-60" : ""}`}
                      >
                        {cell.label}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-soft">
        {LEGEND.map(([tone, label]) => (
          <li key={tone} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded ${TONES[tone].split(" ")[0]}`} /> {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
