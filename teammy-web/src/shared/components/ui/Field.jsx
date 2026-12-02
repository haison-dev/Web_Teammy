// Khung một ô trong form: nhãn, phần phụ bên phải nhãn (vd. bộ đếm ký tự), gợi ý và lỗi.
// Ô nhập bên trong dùng class "field-input" (index.css).
export default function Field({ label, aside, hint, error, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      {(label || aside) && (
        <span className="mb-1.5 flex items-center justify-between gap-3 text-sm font-semibold text-ink">
          <span>{label}</span>
          {aside}
        </span>
      )}
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs font-medium text-rose-600 dark:text-rose-400">{error}</span>
      ) : (
        hint && <span className="mt-1.5 block text-xs text-ink-faint">{hint}</span>
      )}
    </label>
  );
}

/** Bộ đếm ký tự "12/50", đổi màu khi vượt giới hạn. */
export function CharCounter({ value, max }) {
  const length = String(value || "").length;
  return <span className={`text-xs font-normal ${length > max ? "text-rose-600 dark:text-rose-400" : "text-ink-faint"}`}>{length}/{max}</span>;
}
