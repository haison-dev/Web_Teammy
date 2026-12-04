import { useEffect, useRef } from "react";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { useAuthStore } from "@/features/auth/store/authStore";

const DEBOUNCE_MS = 350;

/**
 * Nghe thay đổi realtime của workspace một nhóm và gọi `onChange(changes)` sau một nhịp ngắn.
 *
 * - `entities`: loại thay đổi quan tâm ("task", "column", "comment", "backlog", "milestone").
 * - Thay đổi do chính mình thực hiện bị bỏ qua (giao diện đã cập nhật ngay khi thao tác).
 * - Nhiều sự kiện dồn trong một nhịp chỉ gọi `onChange` một lần với cả danh sách, nên kéo thả liên tục không tải lại liên tục.
 * - Khi kết nối được khôi phục, `onChange` được gọi với một thay đổi `{ entity: "*" }` để tải lại phần đã lỡ.
 *
 * Nhiều hook cùng dùng một nhóm là an toàn: `realtimeClient` đếm số nơi đang dùng mỗi nhóm.
 */
export const useWorkspaceRealtime = (groupId, entities, onChange, { enabled = true } = {}) => {
  const currentUserId = useAuthStore((state) => state.userInfo?.userId);
  // Moderator và admin chỉ xem (không thuộc nhóm) nên hub không cho vào kênh realtime của nhóm.
  const isModerator = useAuthStore((state) => state.role === "moderator" || state.role === "admin");
  const onChangeRef = useRef(onChange);
  const entitiesRef = useRef(entities);
  useEffect(() => {
    onChangeRef.current = onChange;
    entitiesRef.current = entities;
  });

  useEffect(() => {
    // Kênh realtime này dùng chung với chat nhóm và chỉ dành cho người tham gia nhóm.
    if (!groupId || !enabled || isModerator) return undefined;

    let pending = [];
    let timer = null;
    const flush = () => {
      timer = null;
      const changes = pending;
      pending = [];
      if (changes.length > 0) onChangeRef.current?.(changes);
    };
    const queue = (change) => {
      pending.push(change);
      if (!timer) timer = setTimeout(flush, DEBOUNCE_MS);
    };

    realtimeClient.joinGroup(groupId);
    const offChanged = realtimeClient.on("WorkspaceChanged", (change) => {
      if (!change || change.groupId !== groupId) return;
      if (change.actorId && change.actorId === currentUserId) return;
      if (!entitiesRef.current.includes(change.entity)) return;
      queue(change);
    });
    const offReconnected = realtimeClient.on("Reconnected", () => queue({ groupId, entity: "*" }));

    return () => {
      offChanged();
      offReconnected();
      clearTimeout(timer);
      realtimeClient.leaveGroup(groupId);
    };
  }, [groupId, enabled, currentUserId, isModerator]);
};
