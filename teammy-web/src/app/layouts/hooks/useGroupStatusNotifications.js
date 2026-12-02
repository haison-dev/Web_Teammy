import { useEffect, useRef } from "react";
import { groupApi } from "@/features/groups/api/groupApi";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { normalizeRole } from "@/features/auth/utils/roleUtils";

const CLOSE_ACTIONS = ["close_requested", "close_confirmed", "close_rejected"];

const TITLES = {
  close_requested: "Close request received",
  close_confirmed: "Close request accepted",
  close_rejected: "Close request rejected",
};

const buildMessage = (action, groupName) => {
  if (action === "close_requested") return `${groupName} sent a close request`;
  if (action === "close_confirmed") return `Mentor accepted closing ${groupName}`;
  return `Mentor rejected closing ${groupName}`;
};

/**
 * Nhận sự kiện realtime "GroupStatusChanged" về yêu cầu đóng nhóm và biến thành thông báo cho chuông.
 * Mentor chỉ nhận yêu cầu đóng; sinh viên chỉ nhận kết quả chấp nhận hoặc từ chối.
 *
 * @param onNotification Được gọi với mỗi thông báo mới:
 *   { id, groupId, action, type: "group_status", title, message, time: "just now", actions: [] }
 */
export const useGroupStatusNotifications = (role, onNotification) => {
  const groupNameRef = useRef({});
  const onNotificationRef = useRef(onNotification);
  useEffect(() => {
    onNotificationRef.current = onNotification;
  });

  useEffect(() => {
    const getGroupName = async (groupId) => {
      if (groupNameRef.current[groupId]) return groupNameRef.current[groupId];
      try {
        const res = await groupApi.getById(groupId);
        const name = res?.data?.name || res?.data?.title || res?.data?.groupName || `Group ${groupId}`;
        groupNameRef.current = { ...groupNameRef.current, [groupId]: name };
        return name;
      } catch {
        return `Group ${groupId}`;
      }
    };

    const handler = async (payload) => {
      if (!payload) return;
      const { action, groupId } = payload;
      if (!CLOSE_ACTIONS.includes(action)) return;

      const isMentor = normalizeRole(role) === "mentor";
      if (action === "close_requested" && !isMentor) return;
      if (action !== "close_requested" && isMentor) return;

      const groupName = await getGroupName(groupId);
      onNotificationRef.current?.({
        id: `group-status-${groupId}-${action}-${Date.now()}`,
        groupId,
        action,
        type: "group_status",
        title: TITLES[action],
        message: buildMessage(action, groupName),
        time: "just now",
        actions: [],
      });
    };

    return realtimeClient.on("GroupStatusChanged", handler);
  }, [role]);
};
