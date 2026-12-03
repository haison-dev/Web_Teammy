import { useEffect } from "react";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { useRealtimeEvent } from "@/shared/realtime/useRealtime";
import logger from "@/shared/utils/logger";
import { useAuthStore } from "@/features/auth/store/authStore";

/** Mở kết nối realtime khi đã đăng nhập và đóng lại khi đăng xuất. */
export const useRealtimeConnection = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated && !state.userInfo?.mustChangePassword);
  const refreshUser = useAuthStore((state) => state.refreshUser);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const startTimer = setTimeout(() => {
      realtimeClient.start().catch((error) => logger.warn("Không kết nối được realtime", error));
    }, 0);
    return () => {
      clearTimeout(startTimer);
      void realtimeClient.stop();
    };
  }, [isAuthenticated]);

  // Phiên đã lưu từ trước có thể chưa có danh sách quyền: tải lại một lần khi mở ứng dụng.
  useEffect(() => {
    if (isAuthenticated) refreshUser().catch((error) => logger.warn("Không tải được quyền", error));
  }, [isAuthenticated, refreshUser]);

  // Admin đổi phân quyền: tải lại quyền để menu và nút hành động cập nhật ngay.
  useRealtimeEvent("PermissionsChanged", () => {
    if (isAuthenticated) refreshUser().catch((error) => logger.warn("Không tải lại quyền", error));
  });
};
