import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authQueries } from "@/features/auth/api/authQueries";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useActivityInbox } from "./useGroupActivityNotifications";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { moderationKeys } from "@/features/posts/api/moderationQueries";
import { todoKeys } from "@/features/todos/api/todoQueries";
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

  const queryClient = useQueryClient();
  const receive = (item) => {
    setNotifications((prev) => [item, ...prev]);
    setUnreadCount((prev) => prev + 1);
  };
  useGroupStatusNotifications(role, receive);
  const inbox = useActivityInbox(Boolean(role), role);
  useEffect(() => realtimeClient.on("ModerationReportCreated", ({ reportId }) => {
    if (!reportId) return;
    setNotifications((prev) => [{
      id: `moderation-${reportId}`, type: "moderation_report", role,
      title: "Có báo cáo vi phạm mới", message: "Mở trang kiểm duyệt để xem nội dung.", time: "vừa xong",
    }, ...prev]);
    setUnreadCount((prev) => prev + 1);
    void queryClient.invalidateQueries({ queryKey: moderationKeys.reports() });
    void queryClient.invalidateQueries({ queryKey: todoKeys.all() });
  }), [queryClient, role]);

  return { avatarUrl, notifications: [...inbox.items, ...notifications], unreadCount: inbox.unreadCount + unreadCount,
    markAllRead: () => { setUnreadCount(0); inbox.markRead(); } };
};
