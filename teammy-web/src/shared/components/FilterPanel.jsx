// Khung lọc ở cột bên (diễn đàn, đề tài...): tiêu đề nhỏ + các dòng lựa chọn có đếm số.

export function FilterPanel({ title, children }) {
  return (
    <section className="card-raised p-4">
      {title && <p className="px-2 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>}
      {children}
    </section>
  );
}

export function FilterRow({ active, onClick, icon, label, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold transition-colors ${
        active
          ? "bg-blue-50 font-bold text-blue-900 dark:bg-blue-950/60 dark:text-blue-100"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white"
      }`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span className="text-sm font-normal text-slate-400 dark:text-slate-500">{count}</span>}
    </button>
  );
}

/** Chấm màu đánh dấu chuyên ngành trong danh sách lọc (mine: chuyên ngành của người dùng). */
export function MajorDot({ mine = false }) {
  return <span className={`block h-2 w-2 rounded-full ${mine ? "bg-blue-600 dark:bg-blue-400" : "bg-slate-300 dark:bg-slate-600"}`} />;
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
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${
              active
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                : "border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-400"
            }`}
          >
            {m.majorName}
          </button>
        );
      })}
    </div>
  );
}
