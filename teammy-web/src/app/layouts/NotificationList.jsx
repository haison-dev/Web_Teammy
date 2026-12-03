import { useNavigate } from "react-router-dom";
import { BellOff } from "lucide-react";
import { getNotificationLink } from "./hooks/useSession";

// Danh sách thông báo trong hộp thả xuống của chuông. Lời mời có nút Từ chối / Chấp nhận ngay tại chỗ.
export default function NotificationList({ items, processingId, getNotificationId = (n) => n.id, onAccept, onReject }) {
  const navigate = useNavigate();
  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-sm text-ink-faint">
        <BellOff size={20} />
        Chưa có thông báo
      </div>
    );
  }

  return (
    <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto">
      {items.map((n) => {
        const busy = processingId === getNotificationId(n);
        const link = getNotificationLink(n);
        return (
          <li key={n.id} className="px-4 py-3.5 text-sm">
            <button type="button" className="flex w-full gap-3 text-left" onClick={() => link && navigate(link)}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-brand-500"}`} />
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{n.title}</span>
                <span className="mt-0.5 block text-ink-soft">{n.message}</span>
                <span className="mt-1 block text-xs text-ink-faint">{n.time}</span>
              </span>
            </button>
            {n.actions?.includes("accept") && (
              <div className="mt-3 flex gap-2 pl-5">
                <button type="button" disabled={busy} className="btn-ghost flex-1 px-3 py-1.5 text-xs" onClick={() => onReject?.(n)}>
                  Từ chối
                </button>
                <button type="button" disabled={busy} className="btn-primary flex-1 px-3 py-1.5 text-xs" onClick={() => onAccept?.(n)}>
                  Chấp nhận
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
