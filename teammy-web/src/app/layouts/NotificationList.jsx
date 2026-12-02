import { useNavigate } from "react-router-dom";
import { BellOff } from "lucide-react";
import { getNotificationLink } from "./hooks/useSession";

// Danh sách thông báo trong hộp thả xuống của topbar. Mỗi thông báo là một ô có khung.
export default function NotificationList({ items, processingId, getNotificationId = (n) => n.id, onAccept, onReject }) {
  const navigate = useNavigate();
  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8 text-sm text-slate-500 dark:text-slate-400">
        <BellOff size={20} />
        Chưa có thông báo
      </div>
    );
  }

  return (
    <ul className="max-h-96 space-y-2 overflow-y-auto p-2">
      {items.map((n) => {
        const busy = processingId === getNotificationId(n);
        const link = getNotificationLink(n);
        return (
          <li key={n.id} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
            <button type="button" className="w-full text-left" onClick={() => link && navigate(link)}>
              <div className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</div>
              <div className="mt-0.5 text-slate-600 dark:text-slate-400">{n.message}</div>
              <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">{n.time}</div>
            </button>
            {n.actions?.includes("accept") && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  className="btn-outline flex-1 px-2 py-1 text-xs disabled:opacity-60 dark:border-slate-600"
                  onClick={() => onReject?.(n)}
                >
                  Từ chối
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="btn-primary flex-1 px-2 py-1 text-xs"
                  onClick={() => onAccept?.(n)}
                >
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
