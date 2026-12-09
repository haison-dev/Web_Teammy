import { Wifi, WifiOff } from "lucide-react";

export default function NetworkStatusBanner({ status }) {
  const offline = status === "offline";
  const Icon = offline ? WifiOff : Wifi;
  return (
    <div role="status" aria-live="polite" aria-atomic="true"
      className="pointer-events-none fixed inset-x-3 top-3 z-[1000] flex justify-center">
      {status && (
        <div className="flex max-w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink shadow-pop">
          <Icon size={18} aria-hidden="true" className={offline ? "shrink-0 text-amber-600" : "shrink-0 text-emerald-600"} />
          {offline ? "Đã mất kết nối mạng." : "Đã kết nối mạng trở lại."}
        </div>
      )}
    </div>
  );
}
