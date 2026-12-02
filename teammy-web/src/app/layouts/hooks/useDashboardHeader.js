import { useEffect, useState } from "react";
import { authApi } from "@/features/auth/api/authApi";
import { useAuthStore } from "@/features/auth/store/authStore";
import logger from "@/shared/utils/logger";
import { useGroupStatusNotifications } from "./useGroupStatusNotifications";

/**
 * Dữ liệu cho header của trang quản trị (admin, moderator, mentor):
 * ảnh đại diện và thông báo đóng nhóm realtime (mentor nhận yêu cầu đóng).
 */
export const useDashboardHeader = () => {
  const role = useAuthStore((state) => state.role);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    authApi
      .getMe()
      .then((response) => setAvatarUrl(response?.data?.avatarUrl || null))
      .catch((error) => logger.error("Failed to fetch user data:", error));
  }, []);

  useGroupStatusNotifications(role, (item) => {
    setNotifications((prev) => [item, ...prev]);
    setUnreadCount((prev) => prev + 1);
  });

  return { avatarUrl, notifications, unreadCount, markAllRead: () => setUnreadCount(0) };
};
