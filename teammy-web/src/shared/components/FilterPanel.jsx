// Khung lọc ở cột bên (diễn đàn, đề tài...): tiêu đề + các dòng lựa chọn có đếm số.
// Prop tone giữ lại cho tương thích nơi gọi cũ; mọi khung giờ dùng chung màu nhấn brand.

export function FilterPanel({ title, icon, children }) {
  return (
    <section className="card-raised p-3">
      {title && (
        <h2 className="flex items-center gap-2 px-3 pb-2 pt-2 text-xs font-bold uppercase tracking-wider text-ink-faint">
          {icon}
          {title}
        </h2>
      )}
      <div className="space-y-0.5">{children}</div>
    </section>
  );
}

export function FilterRow({ active, onClick, icon, label, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm transition-colors ${
        active ? "bg-brand-50 font-bold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200" : "font-medium text-ink-soft hover:bg-sunken hover:text-ink"
      }`}
    >
      {icon && <span className={`flex w-5 shrink-0 justify-center ${active ? "text-brand-600 dark:text-brand-300" : "text-ink-faint"}`}>{icon}</span>}
      <span className="min-w-0 flex-1 break-words leading-5">{label}</span>
      {count !== undefined && (
        <span className={`min-w-[1.5rem] shrink-0 rounded-full px-2 text-center text-xs font-bold leading-5 ${active ? "bg-brand-500 text-white" : "bg-sunken text-ink-faint"}`}>
          {count}
        </span>
      )}
    </button>
  );
}

/** Chấm màu đánh dấu chuyên ngành trong danh sách lọc (mine: chuyên ngành của người dùng). */
export function MajorDot({ mine = false }) {
  return <span className={`block h-2.5 w-2.5 rounded-full ${mine ? "bg-brand-500" : "bg-line-strong"}`} />;
}

/** Hàng thẻ chuyên ngành cuộn ngang, dùng thay cột lọc trên màn hình hẹp. */
export function MajorChips({ majors, value, onChange, allValue = "" }) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {[{ majorId: allValue, majorName: "Tất cả" }, ...majors].map((m) => {
        const active = value === m.majorId;
        return (
          <button
            key={m.majorId || "all"}
            type="button"
            onClick={() => onChange(m.majorId)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${active ? "bg-ink text-canvas" : "bg-surface text-ink-soft ring-1 ring-line hover:bg-sunken"}`}
          >
            {m.majorName}
          </button>
        );
      })}
    </div>
  );
}
