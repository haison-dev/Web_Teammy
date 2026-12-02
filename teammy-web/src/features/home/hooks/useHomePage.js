import { useAuthStore } from "@/features/auth/store/authStore";
import { getHomePath } from "@/features/auth/utils/roleUtils";
import { useLoginModalStore } from "@/features/auth/store/loginModalStore";

/**
 * Trang chủ (giới thiệu). Nút chính: đã đăng nhập thì tới ctaPath (trang chủ theo vai trò),
 * chưa thì openLogin() mở modal đăng nhập. Hoàn thiện hồ sơ được xử lý ở MainLayout (useProfileGate).
 */
export const useHomePage = () => {
  const role = useAuthStore((state) => state.role);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const openLogin = useLoginModalStore((state) => state.show);

  return { isAuthenticated, ctaPath: getHomePath(role), openLogin };
};
