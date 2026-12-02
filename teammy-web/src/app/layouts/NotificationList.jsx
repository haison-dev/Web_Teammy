import { useNavigate } from "react-router-dom";
import { getNotificationLink } from "./hooks/useSession";

// Danh sách thông báo tạm. Thay bằng thiết kế mới.
export default function NotificationList({ items, processingId, getNotificationId = (n) => n.id, onAccept, onReject }) {
  const navigate = useNavigate();
  if (!items.length) return <p className="p-3 text-sm text-gray-500">No notifications</p>;

  return (
    <ul className="max-h-96 divide-y overflow-y-auto">
      {items.map((n) => {
        const busy = processingId === getNotificationId(n);
        const link = getNotificationLink(n);
        return (
          <li key={n.id} className="p-3 text-sm">
            <button type="button" className="text-left" onClick={() => link && navigate(link)}>
              <div className="font-semibold">{n.title}</div>
              <div>{n.message}</div>
              <div className="text-xs text-gray-500">{n.time}</div>
            </button>
            {n.actions?.includes("accept") && (
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={busy} className="rounded border px-2" onClick={() => onReject?.(n)}>
                  Reject
                </button>
                <button type="button" disabled={busy} className="rounded border px-2" onClick={() => onAccept?.(n)}>
                  Accept
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
