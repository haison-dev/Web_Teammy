// Trạng thái trống: icon, tiêu đề, mô tả và hành động (tùy chọn).
export default function EmptyState({ icon, title, description, action, className = "" }) {
  return (
    <div className={`flex flex-col items-center rounded-3xl border border-dashed border-line-strong px-6 py-12 text-center ${className}`}>
      {icon && <span className="icon-tile h-12 w-12 bg-sunken text-ink-soft">{icon}</span>}
      <p className="mt-4 font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-6 text-ink-soft">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
