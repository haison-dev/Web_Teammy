import { useCallback, useEffect, useRef } from "react";
import { notify } from "@/shared/feedback/feedbackStore";
import { useRealtimeEvent, useRealtimeStatus } from "@/shared/realtime/useRealtime";
import logger from "@/shared/utils/logger";
import { useAuthStore } from "@/features/auth/store/authStore";
import { invitationApi } from "@/features/invitations/api/invitationApi";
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
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isConnected = useRealtimeStatus();
  const isSyncingRef = useRef(false);

  const syncPendingInvitations = useCallback(async () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    try {
      const [direct, fromPosts] = await Promise.all([
        invitationApi.list({ status: "pending" }),
        invitationApi.listFromProfilePosts({ status: "pending" }),
      ]);

      useInvitationStore
        .getState()
        .setPendingInvitations([
          ...(direct.data ?? []).map((item) => normalizeInvitation({ ...item, type: "direct" })),
          ...(fromPosts.data ?? []).map((item) =>
            normalizeInvitation({
              ...item,
              type: "profile-post",
              invitedByName: item.leaderDisplayName || item.invitedByName,
            }),
          ),
        ]);
    } catch (error) {
      logger.error("Không đồng bộ được lời mời đang chờ", error);
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) useInvitationStore.getState().reset();
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && isConnected) syncPendingInvitations();
  }, [isAuthenticated, isConnected, syncPendingInvitations]);

  useRealtimeEvent("InvitationCreated", (payload) => {
    useInvitationStore.getState().addPendingInvitation(normalizeInvitation(payload));
    // Dữ liệu realtime có thể thiếu trường nên tải lại từ API cho đầy đủ.
    syncPendingInvitations();
  });

  useRealtimeEvent("InvitationStatusChanged", (payload) => {
    if (payload.status !== "pending") {
      useInvitationStore.getState().removeInvitation(payload.invitationId || payload.id);
    }
  });

  useRealtimeEvent("PendingUpdated", (payload) => {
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
