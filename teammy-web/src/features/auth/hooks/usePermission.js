import { useAuthStore } from "@/features/auth/store/authStore";

/** Người dùng hiện tại có ít nhất một trong các quyền đã nêu. Quyền tải cùng /auth/me và cập nhật khi admin đổi. */
export const usePermission = (...keys) => {
  const permissions = useAuthStore((state) => state.userInfo?.permissions);
  return keys.some((key) => permissions?.includes(key));
};
