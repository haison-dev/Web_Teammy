import { create } from "zustand";

/**
 * Thông báo và hộp thoại xác nhận, không phụ thuộc thư viện UI.
 * Logic chỉ gọi `notify`, `confirm`, `showDialog`; giao diện hiển thị do `FeedbackHost` đảm nhận,
 * nên đổi thiết kế không phải sửa hook nào.
 */

const TOAST_DURATION_MS = 4500;
let nextId = 0;

export const useFeedbackStore = create((set, get) => ({
  /** [{ id, type: "success" | "error" | "info" | "warning", message, description }] */
  toasts: [],
  /**
   * Hộp thoại đang mở (một lúc chỉ một):
   * { kind: "confirm" | "info", title, content, okText, cancelText, danger, resolve }
   */
  dialog: null,

  pushToast: (toast) => {
    const id = ++nextId;
    set((state) => ({ toasts: [...state.toasts, { id, ...toast }] }));
    setTimeout(() => get().dismissToast(id), toast.duration ?? TOAST_DURATION_MS);
    return id;
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  openDialog: (dialog) => {
    get().dialog?.resolve?.(false);
    set({ dialog });
  },
  closeDialog: (result) => {
    const { dialog } = get();
    set({ dialog: null });
    dialog?.resolve?.(result);
  },
}));

const toast = (type) => (message, description, options = {}) =>
  useFeedbackStore.getState().pushToast({ type, message, description, ...options });

/** Thông báo nổi. Ví dụ: `notify.success("Đã lưu")`, `notify.error("Lỗi", "Chi tiết")`. */
export const notify = {
  success: toast("success"),
  error: toast("error"),
  info: toast("info"),
  warning: toast("warning"),
};

/**
 * Hỏi xác nhận. Trả Promise<boolean>: true khi người dùng đồng ý.
 * @param options.title, options.content (chuỗi hoặc ReactNode), options.okText, options.cancelText, options.danger
 */
export const confirm = (options) =>
  new Promise((resolve) => {
    useFeedbackStore.getState().openDialog({ kind: "confirm", ...options, resolve });
  });

/** Hộp thoại chỉ để đọc (một nút đóng). Trả Promise khi đóng. */
export const showDialog = (options) =>
  new Promise((resolve) => {
    useFeedbackStore.getState().openDialog({ kind: "info", ...options, resolve });
  });
