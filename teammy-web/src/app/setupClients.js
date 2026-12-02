// Gắn phiên đăng nhập vào các client dùng chung. Phải chạy trước khi render ứng dụng.
import { configureHttpClient } from "@/shared/api/httpClient";
import { useAuthStore } from "@/features/auth/store/authStore";
import { ROUTER_URL } from "@/shared/constants/routes";

configureHttpClient({
  onUnauthorized: () => {
    useAuthStore.getState().logout();
    window.location.assign(ROUTER_URL.COMMON.LOGIN);
  },
});
