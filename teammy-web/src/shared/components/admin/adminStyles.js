// Class dùng chung cho các trang quản trị (admin, moderator, mentor).

export const FIELD_CLASS =
  "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-brand-400 focus:ring-2 focus:ring-brand-200 disabled:bg-sunken";

export const LABEL_CLASS = "mb-1.5 block text-sm font-semibold text-ink-soft dark:text-ink-faint";

/** Màu theo "tone": tile (ô icon), top (viền trên), chip (nhãn). */
export const TONES = {
  blue: {
    tile: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
    top: "",
    chip: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
    bar: "from-brand-500 to-brand-300",
  },
  violet: {
    tile: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
    top: "",
    chip: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
    bar: "from-violet-700 to-fuchsia-500",
  },
  emerald: {
    tile: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    top: "",
    chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    bar: "from-emerald-700 to-emerald-400",
  },
  amber: {
    tile: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    top: "",
    chip: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    bar: "from-amber-600 to-yellow-400",
  },
  rose: {
    tile: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
    top: "",
    chip: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
    bar: "from-rose-700 to-orange-400",
  },
  slate: {
    tile: "bg-sunken text-ink-soft dark:text-ink-faint",
    top: "",
    chip: "bg-sunken text-ink-soft",
    bar: "from-ink-faint to-line-strong",
  },
};
