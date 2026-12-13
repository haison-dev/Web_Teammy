import { create } from "zustand";

/**
 * Trạng thái mở/đóng của modal đăng nhập trên các trang công khai (PublicLayout hiển thị modal).
 * signedOut: vừa chủ động đăng xuất. ProtectedRoute có thể kịp chuyển về trang chủ kèm LOGIN_ROUTE_STATE trước
 * khi điều hướng đăng xuất xong, nên lần mở modal theo route kế tiếp phải bỏ qua.
 */
export const useLoginModalStore = create((set) => ({
  open: false,
  signedOut: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
