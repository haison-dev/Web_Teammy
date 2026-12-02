import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { useFeedbackStore } from "./feedbackStore";

// Hiển thị thông báo (toast) và hộp thoại xác nhận. API nằm trong feedbackStore (notify, confirm, showDialog).

const TOAST = {
  success: { Icon: CircleCheck, className: "text-emerald-600 dark:text-emerald-400" },
  error: { Icon: CircleAlert, className: "text-rose-600 dark:text-rose-400" },
  info: { Icon: Info, className: "text-sky-600 dark:text-sky-400" },
  warning: { Icon: TriangleAlert, className: "text-amber-600 dark:text-amber-400" },
};

export default function FeedbackHost() {
  const { toasts, dismissToast, dialog, closeDialog } = useFeedbackStore();

  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[1000] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:items-end">
        {toasts.map((t) => {
          const { Icon, className } = TOAST[t.type] || TOAST.info;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm animate-pop-in items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-sm shadow-pop"
            >
              <Icon size={19} className={`mt-px shrink-0 ${className}`} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{t.message}</p>
                {t.description && <p className="mt-0.5 whitespace-pre-line leading-6 text-ink-soft">{t.description}</p>}
              </div>
              <button type="button" aria-label="Đóng thông báo" onClick={() => dismissToast(t.id)} className="btn-icon -m-1 size-7">
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>

      {dialog && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px] dark:bg-black/60">
          <div role="alertdialog" aria-modal="true" className="w-full max-w-md animate-pop-in rounded-[2rem] border border-line bg-surface p-6 shadow-pop">
            {dialog.title && <h2 className="font-display text-lg font-bold text-ink">{dialog.title}</h2>}
            <div className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-soft">{dialog.content}</div>
            <div className="mt-6 flex justify-end gap-2">
              {dialog.kind === "confirm" && (
                <button type="button" className="btn-ghost px-5 py-2.5 text-sm" onClick={() => closeDialog(false)}>
                  {dialog.cancelText || "Hủy"}
                </button>
              )}
              <button
                type="button"
                autoFocus
                className={`${dialog.danger ? "btn-base bg-rose-600 text-white hover:bg-rose-700" : "btn-primary"} px-5 py-2.5 text-sm`}
                onClick={() => closeDialog(true)}
              >
                {dialog.okText || "Đồng ý"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
