import { ArrowDown, ArrowUp, CalendarClock, Equal } from "lucide-react";
import SharedAvatar from "@/shared/components/Avatar";
import { DUE_STYLES, dueState, formatShortDate, priorityStyle } from "@/features/workspace/utils/workspaceUi";

// Các mảnh giao diện nhỏ dùng chung trong workspace.

export function Avatar({ name, url, size = "h-7 w-7 text-[11px]", className = "" }) {
  return <SharedAvatar name={name} url={url} size={size} className={className} />;
}

// Cỡ cho ô "+n"; khớp với SIZES của Avatar để chữ luôn nằm gọn trong vòng tròn.
const BOX = { xs: "h-6 w-6 text-[10px]", sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm" };

/** Nhiều avatar chồng lên nhau; quá max thì hiện "+n". size: "xs" | "sm" | "md" hoặc chuỗi class có cả cỡ chữ. */
export function AvatarStack({ people = [], max = 3, size = "h-7 w-7 text-[11px]" }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  if (!people.length) return null;
  return (
    <span className="flex items-center -space-x-1.5">
      {shown.map((p, i) => (
        <Avatar key={p.id || p.email || i} name={p.name} url={p.avatarUrl} size={size} className="ring-2 ring-surface" />
      ))}
      {rest > 0 && (
        <span className={`${BOX[size] || size} flex shrink-0 items-center justify-center rounded-full bg-sunken font-bold text-ink-soft ring-2 ring-surface`}>
          +{rest}
        </span>
      )}
    </span>
  );
}

const PRIORITY_ICONS = { high: ArrowUp, medium: Equal, low: ArrowDown };

/** Độ ưu tiên: icon mũi tên (cao/trung bình/thấp) kèm nhãnếu showLabel. */
export function PriorityBadge({ priority, showLabel = false }) {
  const key = String(priority || "").toLowerCase();
  const style = priorityStyle(key);
  if (!style) return null;
  const Icon = PRIORITY_ICONS[key];
  return showLabel ? (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${style.badge}`}>
      <Icon size={13} strokeWidth={3} /> {style.label}
    </span>
  ) : (
    <span title={`Ưu tiên ${style.label.toLowerCase()}`} className={style.text}>
      <Icon size={16} strokeWidth={3} />
    </span>
  );
}

export function DueChip({ dueDate, isDone }) {
  const state = dueState(dueDate, isDone);
  if (!state) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold ${DUE_STYLES[state]}`}>
      <CalendarClock size={12} /> {formatShortDate(dueDate)}
    </span>
  );
}

export function EmptyState({ icon, title, children }) {
  return (
    <div className="card-raised px-6 py-14 text-center">
      {icon && <span className="icon-tile mx-auto mb-3 h-12 w-12 bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{icon}</span>}
      <p className="font-display text-lg font-bold text-ink">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-faint dark:text-ink-faint">{children}</p>}
    </div>
  );
}
