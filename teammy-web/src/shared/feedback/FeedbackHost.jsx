import { useFeedbackStore } from "./feedbackStore";

// Giao diện tạm cho thông báo và hộp thoại. Thay bằng thiết kế mới; API trong feedbackStore giữ nguyên.

const TOAST_STYLE = {
  success: "border-green-500",
  error: "border-red-500",
  info: "border-blue-500",
  warning: "border-yellow-500",
};

export default function FeedbackHost() {
  const { toasts, dismissToast, dialog, closeDialog } = useFeedbackStore();

  return (
    <>
      <div className="fixed right-4 top-4 z-[1000] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            onClick={() => dismissToast(t.id)}
            className={`cursor-pointer rounded border-l-4 bg-white p-3 text-sm shadow ${TOAST_STYLE[t.type]}`}
          >
            <div className="font-semibold">{t.message}</div>
            {t.description && <div className="mt-1 whitespace-pre-line">{t.description}</div>}
          </div>
        ))}
      </div>

      {dialog && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded bg-white p-4 shadow">
            {dialog.title && <h2 className="mb-2 font-semibold">{dialog.title}</h2>}
            <div className="mb-4 whitespace-pre-line text-sm">{dialog.content}</div>
            <div className="flex justify-end gap-2">
              {dialog.kind === "confirm" && (
                <button type="button" className="rounded border px-3 py-1" onClick={() => closeDialog(false)}>
                  {dialog.cancelText || "Cancel"}
                </button>
              )}
              <button
                type="button"
                className={`rounded px-3 py-1 text-white ${dialog.danger ? "bg-red-600" : "bg-gray-900"}`}
                onClick={() => closeDialog(true)}
              >
                {dialog.okText || "OK"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
