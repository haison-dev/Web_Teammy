import { useCallback, useEffect, useRef } from "react";
import { notify } from "@/shared/feedback/feedbackStore";
import { useRealtimeEvent, useRealtimeStatus } from "@/shared/realtime/useRealtime";
import { useTranslation } from "@/shared/hooks/useTranslation";
import logger from "@/shared/utils/logger";
import { useAuthStore } from "@/features/auth/store/authStore";
import { invitationApi } from "@/features/invitations/api/invitationApi";
import { useInvitationStore } from "@/features/invitations/store/invitationStore";
import { normalizeInvitation } from "@/features/invitations/utils/invitationUtils";

const APPLICATION_NOTICES = {
  pending: {
    type: "info",
    titleKey: "notifications.applicationSubmitted",
    title: "Application Submitted",
    describe: (post) => `Your application for "${post}" has been submitted`,
    duration: 3,
  },
  approved: {
    type: "success",
    titleKey: "notifications.applicationApproved",
    title: "Application Approved! 🎉",
    describe: (post) => `Congratulations! You've been selected for "${post}"`,
    duration: 5,
  },
  rejected: {
    type: "error",
    titleKey: "notifications.applicationRejected",
    title: "Application Reviewed",
    describe: (post) => `Your application for "${post}" was not selected`,
    duration: 5,
  },
  withdrawn: {
    type: "info",
    titleKey: "notifications.applicationWithdrawn",
    title: "Application Withdrawn",
    describe: (post) => `Your application for "${post}" has been withdrawn`,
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
  const { t } = useTranslation();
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
    if (Array.isArray(payload.candidates)) {
      useInvitationStore.getState().upsertApplications(payload);
    }

    const notice = APPLICATION_NOTICES[payload.status];
    if (notice) {
      notify[notice.type](
        t(notice.titleKey) || notice.title,
        notice.describe(payload.postTitle),
        notice.duration ? { duration: notice.duration * 1000 } : undefined,
      );
    }
  });
};
