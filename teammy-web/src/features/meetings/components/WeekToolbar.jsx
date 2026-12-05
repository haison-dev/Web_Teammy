import { ChevronLeft, ChevronRight } from "lucide-react";

// Thanh chuyển tuần của bảng lịch; children là các nút hành động ở bên phải.
export default function WeekToolbar({ week, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <button type="button" className="btn-outline btn-icon h-10 w-10" onClick={week.prev} aria-label="Tuần trước">
          <ChevronLeft size={16} />
        </button>
        <button type="button" className="btn-outline btn-icon h-10 w-10" onClick={week.next} aria-label="Tuần sau">
          <ChevronRight size={16} />
        </button>
        <button type="button" className="btn-outline" onClick={week.today}>
          Tuần này
        </button>
        <span className="ml-2 text-sm font-semibold text-ink">
          {week.weekStart.format("DD/MM")} – {week.weekStart.add(6, "day").format("DD/MM/YYYY")}
        </span>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
