import { useEffect, useRef } from "react";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { queryClient } from "@/shared/api/queryClient";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { normalizeRole } from "@/features/auth/utils/roleUtils";

const CLOSE_ACTIONS = ["close_requested", "close_confirmed", "close_rejected"];

const TITLES = {
  close_requested: "Nhận được yêu cầu đóng nhóm",
  close_confirmed: "Yêu cầu đóng nhóm được chấp nhận",
  close_rejected: "Yêu cầu đóng nhóm bị từ chối",
};

const buildMessage = (action, groupName) => {
  if (action === "close_requested") return `Nhóm ${groupName} đã gửi yêu cầu đóng nhóm.`;
  if (action === "close_confirmed") return `Mentor đã chấp nhận đóng nhóm ${groupName}.`;
  return `Mentor đã từ chối đóng nhóm ${groupName}.`;
};

/**
 * Nhận sự kiện realtime "GroupStatusChanged" về yêu cầu đóng nhóm và biến thành thông báo cho chuông.
 * Mentor chỉ nhận yêu cầu đóng; sinh viên chỉ nhận kết quả chấp nhận hoặc từ chối.
 *
 * @param onNotification Được gọi với mỗi thông báo mới:
 *   { id, groupId, action, type: "group_status", title, message, time: "vừa xong", actions: [] }
 */
export const useGroupStatusNotifications = (role, onNotification) => {
  const onNotificationRef = useRef(onNotification);
  useEffect(() => {
    onNotificationRef.current = onNotification;
  });

  useEffect(() => {
    // Tên nhóm lấy từ bộ đệm chi tiết nhóm (gọi API nếu chưa có).
    const getGroupName = async (groupId) => {
      try {
        const data = await queryClient.fetchQuery({ ...groupQueries.detail(groupId), staleTime: Infinity });
        return data?.name || data?.title || data?.groupName || `Nhóm ${groupId}`;
      } catch {
        return `Nhóm ${groupId}`;
      }
    };

    const handler = async (payload) => {
      if (!payload) return;
      const { action, groupId } = payload;
      if (!CLOSE_ACTIONS.includes(action)) return;

      const isMentor = normalizeRole(role) === "mentor";
      if (action === "close_requested" && !isMentor) return;
      if (action !== "close_requested" && isMentor) return;

      // Trạng thái nhóm vừa đổi: đánh dấu dữ liệu nhóm cũ để trang đang mở tải lại khi cần.
      queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId), refetchType: "none" });
      queryClient.invalidateQueries({ queryKey: groupKeys.lists(), refetchType: "none" });
      const groupName = await getGroupName(groupId);
      onNotificationRef.current?.({
        id: `group-status-${groupId}-${action}-${Date.now()}`,
        groupId,
        action,
        type: "group_status",
        title: TITLES[action],
        message: buildMessage(action, groupName),
        time: "vừa xong",
        actions: [],
      });
    };

    return realtimeClient.on("GroupStatusChanged", handler);
  }, [role]);
};
