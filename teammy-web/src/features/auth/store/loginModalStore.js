import { create } from "zustand";

/** Trạng thái mở/đóng của modal đăng nhập trên các trang công khai (PublicLayout hiển thị modal). */
export const useLoginModalStore = create((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
