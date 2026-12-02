// Gắn phiên đăng nhập vào các client dùng chung. Phải chạy trước khi render ứng dụng.
import { configureHttpClient } from "@/shared/api/httpClient";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { useAuthStore } from "@/features/auth/store/authStore";
import { ROUTER_URL } from "@/shared/constants/routes";

const getToken = () => useAuthStore.getState().token;

configureHttpClient({
  getToken,
  onUnauthorized: () => {
    useAuthStore.getState().logout();
    window.location.assign(ROUTER_URL.COMMON.LOGIN);
  },
});

realtimeClient.configure({ getToken });
