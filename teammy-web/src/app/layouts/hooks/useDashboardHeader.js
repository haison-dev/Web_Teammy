import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { authQueries } from "@/features/auth/api/authQueries";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useGroupStatusNotifications } from "./useGroupStatusNotifications";

/**
 * Dữ liệu cho header của trang quản trị (admin, moderator, mentor):
 * ảnh đại diện và thông báo đóng nhóm realtime (mentor nhận yêu cầu đóng).
 */
export const useDashboardHeader = () => {
  const role = useAuthStore((state) => state.role);
  const avatarUrl = useQuery(authQueries.me()).data?.avatarUrl || null;
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useGroupStatusNotifications(role, (item) => {
    setNotifications((prev) => [item, ...prev]);
    setUnreadCount((prev) => prev + 1);
  });

  return { avatarUrl, notifications, unreadCount, markAllRead: () => setUnreadCount(0) };
};
