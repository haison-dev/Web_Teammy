import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/shared/feedback/feedbackStore";
import { useRealtimeEvent, useRealtimeStatus } from "@/shared/realtime/useRealtime";
import logger from "@/shared/utils/logger";
import { useAuthStore } from "@/features/auth/store/authStore";
import { invitationKeys, invitationQueries } from "@/features/invitations/api/invitationQueries";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { useInvitationStore } from "@/features/invitations/store/invitationStore";
import { normalizeInvitation } from "@/features/invitations/utils/invitationUtils";

const APPLICATION_NOTICES = {
  pending: {
    type: "info",
    title: "Đã gửi đơn ứng tuyển",
    describe: (post) => `Đơn ứng tuyển của bạn cho "${post}" đã được gửi`,
    duration: 3,
  },
  approved: {
    type: "success",
    title: "Đơn ứng tuyển được chấp nhận! 🎉",
    describe: (post) => `Chúc mừng! Bạn đã được chọn vào "${post}"`,
    duration: 5,
  },
  rejected: {
    type: "error",
    title: "Đơn ứng tuyển đã được xem xét",
    describe: (post) => `Đơn ứng tuyển của bạn cho "${post}" không được chọn`,
    duration: 5,
  },
  withdrawn: {
    type: "info",
    title: "Đã rút đơn ứng tuyển",
    describe: (post) => `Đơn ứng tuyển của bạn cho "${post}" đã được rút`,
    duration: 3,
  },
};

/**
 * Nơi duy nhất đưa lời mời và đơn xin tham gia từ API, SignalR vào store.
 * Chỉ gọi một lần ở gốc ứng dụng; màn hình khác đọc từ useInvitationStore.
 */
export const useInvitationSync = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated && !state.userInfo?.mustChangePassword);
  const isConnected = useRealtimeStatus();
  const queryClient = useQueryClient();

  // Lời mời đang chờ: tải khi đã đăng nhập và kết nối realtime, rồi đổ vào store (realtime thêm/bớt trên store).
  const pendingQuery = useQuery({ ...invitationQueries.pending(), enabled: isAuthenticated && isConnected });
  useEffect(() => {
    if (pendingQuery.data) useInvitationStore.getState().setPendingInvitations(pendingQuery.data);
  }, [pendingQuery.data]);
  useEffect(() => {
    if (pendingQuery.error) logger.error("Không đồng bộ được lời mời đang chờ", pendingQuery.error);
  }, [pendingQuery.error]);
  const syncPendingInvitations = () => queryClient.invalidateQueries({ queryKey: invitationKeys.pending() });

  useEffect(() => {
    if (!isAuthenticated) useInvitationStore.getState().reset();
  }, [isAuthenticated]);

  // Mất kết nối rồi nối lại: tải lại để không sót lời mời.
  useEffect(() => realtimeClient.on("Reconnected", () => queryClient.invalidateQueries({ queryKey: invitationKeys.pending() })), [queryClient]);

  useRealtimeEvent("InvitationCreated", (payload) => {
    useInvitationStore.getState().addPendingInvitation(normalizeInvitation(payload));
    // Dữ liệu realtime có thể thiếu trường nên tải lại từ API cho đầy đủ.
    syncPendingInvitations();
  });

  useRealtimeEvent("InvitationStatusChanged", (payload) => {
    if (payload.status !== "pending") {
      useInvitationStore.getState().removeInvitation(payload.invitationId || payload.id);
      queryClient.invalidateQueries({ queryKey: invitationKeys.pending(), refetchType: "none" });
    }
  });

  useRealtimeEvent("PendingUpdated", (payload) => {
    // Đơn chờ của nhóm đổi: trang nhóm đang mở tự làm mới.
    if (payload.groupId) queryClient.invalidateQueries({ queryKey: groupKeys.pendingRequests(payload.groupId) });
    // Đơn của mình được duyệt: mình vừa vào nhóm.
    if (payload.status === "approved") queryClient.invalidateQueries({ queryKey: groupKeys.lists() });
    // Trưởng nhóm nhận đơn ứng tuyển mới (backend gửi thẳng tới người dùng, kèm thông tin người ứng tuyển).
    if (Array.isArray(payload.candidates) && payload.candidates.length > 0) {
      useInvitationStore.getState().upsertApplications(payload);
      const first = payload.candidates[0];
      const others = payload.candidates.length - 1;
      notify.info(
        "Có đơn ứng tuyển mới",
        `${first.userName || "Một sinh viên"}${others > 0 ? ` và ${others} người khác` : ""} muốn vào nhóm ${payload.groupName || "của bạn"}.`,
      );
    }

    const notice = APPLICATION_NOTICES[payload.status];
    if (notice) {
      notify[notice.type](
        notice.title,
        notice.describe(payload.postTitle),
        notice.duration ? { duration: notice.duration * 1000 } : undefined,
      );
    }
  });
};
