import dayjs from "dayjs";

// Hằng và hàm hiển thị dùng chung cho giao diện workspace (không chứa logic nghiệp vụ).

/** Độ ưu tiên: nhãn, màu và biểu tượng (tên icon lucide, chọn ở WorkspaceBits). */
export const PRIORITY_STYLES = {
  high: {
    label: "Cao",
    badge: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
    bar: "",
    text: "text-rose-600 dark:text-rose-400",
  },
  medium: {
    label: "Trung bình",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    bar: "",
    text: "text-amber-600 dark:text-amber-400",
  },
  low: {
    label: "Thấp",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    bar: "",
    text: "text-emerald-600 dark:text-emerald-400",
  },
};

export const priorityStyle = (value) => PRIORITY_STYLES[String(value || "").toLowerCase()] || null;

/** Màu cột trên bảng: cột "xong" xanh lục, các cột còn lại xoay vòng theo thứ tự. */
const STAGE_TONES = [
  { top: "", dot: "bg-ink-faint", chip: "bg-sunken text-ink-soft" },
  { top: "", dot: "bg-brand-500", chip: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  { top: "", dot: "bg-amber-500", chip: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  { top: "", dot: "bg-violet-600", chip: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300" },
];
const DONE_TONE = { top: "", dot: "bg-emerald-600", chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" };

export const columnTone = (index, isDone) => (isDone ? DONE_TONE : STAGE_TONES[index % STAGE_TONES.length]);

/** Hạn: "overdue" (quá hạn), "soon" (trong 2 ngày tới), "ok", hoặc null khi không có hạn. */
export const dueState = (dueDate, isDone = false) => {
  const date = dueDate ? dayjs(dueDate) : null;
  if (!date?.isValid()) return null;
  if (isDone) return "ok";
  if (date.isBefore(dayjs().startOf("day"))) return "overdue";
  if (date.diff(dayjs().startOf("day"), "day") <= 2) return "soon";
  return "ok";
};

export const DUE_STYLES = {
  overdue: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  soon: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  ok: "bg-sunken text-ink-soft dark:text-ink-faint",
};

export const formatDate = (value) => {
  const date = value ? dayjs(value) : null;
  return date?.isValid() ? date.format("DD/MM/YYYY") : "";
};

export const formatShortDate = (value) => {
  const date = value ? dayjs(value) : null;
  return date?.isValid() ? date.format("DD/MM") : "";
};

/** Mã ngắn kiểu Jira từ id của task. */
export const taskKey = (id) => (id ? `TM-${String(id).replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase()}` : "TM");
