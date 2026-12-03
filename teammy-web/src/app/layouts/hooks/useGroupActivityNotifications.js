import { useEffect, useRef } from "react";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { describeGroupNotification } from "@/features/groups/utils/activityText";

/**
 * Nhận sự kiện realtime "GroupNotification" (hoạt động liên quan tới nhóm của mình: được giao việc, bình luận,
 * cột mốc, thành viên ra vào...) và biến thành thông báo cho chuông. Backend đã loại người thực hiện khỏi danh sách nhận.
 *
 * @param onNotification Được gọi với mỗi thông báo mới:
 *   { id, type: "group_activity", groupId, action, title, message, time: "vừa xong", actions: [] }
 */
export const useGroupActivityNotifications = (onNotification) => {
  const onNotificationRef = useRef(onNotification);
  useEffect(() => {
    onNotificationRef.current = onNotification;
  });

  useEffect(
    () =>
      realtimeClient.on("GroupNotification", (activity) => {
        if (!activity?.activityId) return;
        onNotificationRef.current?.({
          id: `group-activity-${activity.activityId}`,
          type: "group_activity",
          groupId: activity.groupId,
          action: activity.action,
          ...describeGroupNotification(activity),
          time: "vừa xong",
          actions: [],
        });
      }),
    [],
  );
};
