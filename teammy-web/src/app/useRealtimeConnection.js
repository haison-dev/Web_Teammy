import { useEffect } from "react";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import logger from "@/shared/utils/logger";
import { useAuthStore } from "@/features/auth/store/authStore";

/** Mở kết nối realtime khi đã đăng nhập và đóng lại khi đăng xuất. */
export const useRealtimeConnection = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated && !state.userInfo?.mustChangePassword);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    realtimeClient
      .start()
      .catch((error) => logger.warn("Không kết nối được realtime", error));
    return () => {
      realtimeClient.stop();
    };
  }, [isAuthenticated]);
};
