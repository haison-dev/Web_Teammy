import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { describeGroupNotification } from "@/features/groups/utils/activityText";
import { httpClient } from "@/shared/api/httpClient";
import { realtimeClient } from "@/shared/realtime/realtimeClient";

export const useActivityInbox = (enabled, role) => {
  const userId = useAuthStore((state) => state.userInfo?.userId);
  const queryClient = useQueryClient();
  const inbox = useQuery({
    queryKey: ["activity-inbox", userId],
    enabled: enabled && Boolean(userId),
    queryFn: async () => (await httpClient.get("/activity-inbox")).data,
  });

  useEffect(() => {
    if (!enabled || !userId) return undefined;
    const refresh = () => void queryClient.invalidateQueries({ queryKey: ["activity-inbox", userId] });
    const offActivity = realtimeClient.on("GroupNotification", refresh);
    const offReconnect = realtimeClient.on("Reconnected", refresh);
    return () => { offActivity(); offReconnect(); };
  }, [enabled, queryClient, userId]);

  const items = (inbox.data?.items ?? []).map((activity) => ({
    ...activity,
    id: `group-activity-${activity.activityId}`,
    type: "group_activity",
    role,
    ...describeGroupNotification(activity),
    time: new Date(activity.createdAt).toLocaleString("vi-VN"),
    actions: [],
  }));
  const markRead = async () => {
    const activityIds = items.filter((item) => !item.isRead).map((item) => item.activityId);
    if (activityIds.length === 0) return;
    try {
      await httpClient.post("/activity-inbox/read", { activityIds });
      await queryClient.invalidateQueries({ queryKey: ["activity-inbox", userId] });
    } catch {
      // Thông báo vẫn nằm trong hộp thư để lần mở sau có thể đánh dấu lại.
    }
  };

  return { items, unreadCount: inbox.data?.unreadCount ?? 0, markRead };
};
