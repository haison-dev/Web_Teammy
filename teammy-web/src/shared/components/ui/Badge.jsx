// Nhãn nhỏ bo tròn. tone: neutral | brand | green | amber | rose | blue | violet.

const TONES = {
  neutral: "bg-sunken text-ink-soft",
  brand: "bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200",
  green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  // Tên khác của green: Panel và StatCard dùng "emerald", nhiều trang ghi theo.
  emerald: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  blue: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  violet: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
};

export default function Badge({ tone = "neutral", icon, children, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone] || TONES.neutral} ${className}`}>
      {icon}
      {children}
    </span>
  );
}

/** Trạng thái nhóm → nhãn tiếng Việt và màu. */
const GROUP_STATUS_BADGE = {
  recruiting: { label: "Đang tuyển", tone: "green" },
  active: { label: "Đang làm đồ án", tone: "blue" },
  pending_close: { label: "Chờ đóng nhóm", tone: "amber" },
  closed: { label: "Đã đóng", tone: "neutral" },
};

export function GroupStatusBadge({ status }) {
  const s = GROUP_STATUS_BADGE[String(status || "").toLowerCase()] || { label: status || "—", tone: "neutral" };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
