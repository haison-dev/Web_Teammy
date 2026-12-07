import { useAuthStore } from "@/features/auth/store/authStore";
import { getHomePath } from "@/features/auth/utils/roleUtils";
import { useLoginModalStore } from "@/features/auth/store/loginModalStore";
import { useScrollProgress } from "@/features/home/hooks/useScrollProgress";

/**
 * Trang chủ (giới thiệu). Nút chính: đã đăng nhập thì tới ctaPath (trang chủ theo vai trò),
 * chưa thì openLogin() mở modal đăng nhập. Hoàn thiện hồ sơ được xử lý ở MainLayout (useProfileGate).
 * heroRef, processRef gắn vào phần tử để CSS đọc --progress khi cuộn (xem useScrollProgress).
 */
export const useHomePage = () => {
  const role = useAuthStore((state) => state.role);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const openLogin = useLoginModalStore((state) => state.show);
  // Hero: 0 ở đầu trang, 1 khi đã cuộn hết hero; các thẻ minh họa trôi lệch nhau theo giá trị này.
  const heroRef = useScrollProgress(0);
  // Quy trình: đường nối các bước tô màu dần khi danh sách đi qua 60% chiều cao màn hình.
  const processRef = useScrollProgress(0.6);

  return { isAuthenticated, ctaPath: getHomePath(role), openLogin, heroRef, processRef };
};
