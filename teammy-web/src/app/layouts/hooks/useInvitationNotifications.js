import { useCallback, useEffect, useRef, useState } from "react";
import { invitationApi } from "@/features/invitations/api/invitationApi";
import { useInvitationStore } from "@/features/invitations/store/invitationStore";
import { useAuthStore } from "@/features/auth/store/authStore";
import { notify } from "@/shared/feedback/feedbackStore";
import { useGroupStatusNotifications } from "./useGroupStatusNotifications";

/** Khóa nhận diện một lời mời, dùng để bỏ trùng giữa dữ liệu API và realtime. */
export const getInviteKey = (inv = {}) => {
  if (inv.postId && inv.candidateId) return `${inv.postId}-${inv.candidateId}`;
  if (inv.groupId && inv.candidateId) return `${inv.groupId}-${inv.candidateId}`;
  return inv.invitationId || inv.id || inv.candidateId || inv.groupId;
};

const useRelativeTime = () => {
  return useCallback(
    (iso) => {
      if (!iso) return "";
      const diff = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
      if (diff < 60) return `${Math.floor(diff)} ${"giây trước"}`;
      if (diff < 3600) return `${Math.floor(diff / 60)} ${"phút trước"}`;
      if (diff < 86400) return `${Math.floor(diff / 3600)} ${"giờ trước"}`;
      return `${Math.floor(diff / 86400)} ${"ngày trước"}`;
    },
    [],
  );
};

/**
 * Thông báo ở chuông của sinh viên: lời mời vào nhóm (trực tiếp, qua bài đăng hồ sơ, realtime),
 * đơn ứng tuyển mới vào nhóm mình và sự kiện đóng nhóm.
 *
 * Mỗi thông báo: { id, type: "direct" | "post" | "realtime" | "application" | "group_status",
 *   title, message, time, actions: ["reject", "accept"] | [], postId?, candidateId?, invitationId?, groupId? }
 *
 * accept(n) / reject(n) xử lý lời mời; processingId là id đang xử lý (chặn bấm hai lần).
 */
export const useInvitationNotifications = () => {
  const formatRelative = useRelativeTime();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const role = useAuthStore((state) => state.role);
  const pendingInvitations = useInvitationStore((state) => state.pendingInvitations);
  const applications = useInvitationStore((state) => state.applications);
  const removeInvitation = useInvitationStore((state) => state.removeInvitation);

  const [notifications, setNotifications] = useState([]);
  const [processingId, setProcessingId] = useState(null);
  const processingRef = useRef(null);
  const fetchedRef = useRef(false);

  const toRealtimeItem = useCallback(
    (inv) => {
      const isPostInvite = inv.type === "profile-post" || inv.type === "post";
      const inviter =
        inv.invitedByName || inv.invitedBy || inv.leaderDisplayName || inv.leaderName || inv.senderName ||
        "Ai đó";
      return {
        id: getInviteKey(inv),
        invitationId: inv.invitationId || inv.id,
        type: isPostInvite ? "post" : "realtime",
        postId: inv.postId,
        candidateId: inv.candidateId,
        title: "Lời mời tham gia nhóm",
        message: isPostInvite
          ? `${inviter} invited you from a profile post${inv.postTitle ? `: ${inv.postTitle}` : ""}`
          : `${inviter} invited you to ${inv.groupName || inv.projectName || "a group"}`,
        time: formatRelative(inv.createdAt),
        actions: ["reject", "accept"],
      };
    },
    [formatRelative],
  );

  useGroupStatusNotifications(role, (item) => setNotifications((prev) => [item, ...prev]));

  // Lời mời realtime mới: gộp vào danh sách, giữ lại các đơn ứng tuyển đang có.
  useEffect(() => {
    const items = pendingInvitations
      .filter((inv) => inv.status === "pending" || !inv.status)
      .map(toRealtimeItem);
    setNotifications((prev) => {
      const unique = new Map();
      items.forEach((item) => item.id && unique.set(item.id, item));
      prev.forEach((item) => {
        if (item.type === "application" || item.type === "group_status") unique.set(item.id, item);
      });
      return [...unique.values()];
    });
  }, [pendingInvitations, toRealtimeItem]);

  // Đơn ứng tuyển vào nhóm mình (trưởng nhóm): luôn khớp với store, nên đơn mới qua realtime hiện ngay
  // và đơn đã duyệt hoặc từ chối tự biến mất khỏi chuông.
  useEffect(() => {
    const items = applications
      .filter((app) => app.status === "pending")
      .map((app) => ({
        id: `app-${app.id}`,
        type: "application",
        applicationId: app.id,
        groupId: app.groupId,
        title: "Đơn ứng tuyển mới",
        message: `${app.userName || "Một sinh viên"} muốn vào nhóm ${app.groupName || "của bạn"}${app.message ? `: "${app.message}"` : "."}`,
        name: app.userName,
        avatarUrl: app.userAvatar,
        time: formatRelative(app.appliedAt),
        actions: [],
      }));
    setNotifications((prev) => [...items, ...prev.filter((n) => n.type !== "application")]);
  }, [applications, formatRelative]);

  // Tải lời mời đang chờ một lần sau khi đăng nhập.
  useEffect(() => {
    if (!isAuthenticated) {
      fetchedRef.current = false;
      setNotifications([]);
      return;
    }
    if (fetchedRef.current) return;
    fetchedRef.current = true;

    (async () => {
      const realtimeItems = pendingInvitations.map(toRealtimeItem);
      try {
        const [directRes, postRes] = await Promise.all([
          invitationApi.list({ status: "pending" }),
          invitationApi.listFromProfilePosts({ status: "pending" }),
        ]);
        const directItems = (Array.isArray(directRes?.data) ? directRes.data : []).map((i) => ({
          id: getInviteKey(i) || i.invitationId || i.id,
          type: "direct",
          title: "Lời mời tham gia nhóm",
          message: `${i.invitedByName || "Ai đó"} ${
            "đã mời bạn tham gia dự án:"
          } ${i.groupName || ""}`,
          time: formatRelative(i.createdAt),
          actions: ["reject", "accept"],
        }));
        const postItems = (Array.isArray(postRes?.data) ? postRes.data : []).map((p) => ({
          id: getInviteKey(p) || `${p.postId}-${p.candidateId}`,
          type: "post",
          postId: p.postId,
          candidateId: p.candidateId,
          title: "Lời Mời Từ Bài Đăng",
          message: `${p.leaderDisplayName || "Ai đó"} ${"đã mời bạn từ bài đăng cá nhân của bạn"}`,
          time: formatRelative(p.createdAt),
          actions: ["reject", "accept"],
        }));
        const unique = new Map();
        [...realtimeItems, ...directItems, ...postItems].forEach((n) => {
          const key = getInviteKey(n) || n.id;
          if (key && !unique.has(key)) unique.set(key, n);
        });
        // Giữ lại thông báo đơn ứng tuyển và đóng nhóm đã có, chỉ thay phần lời mời.
        setNotifications((prev) => [...prev.filter((n) => n.type === "application" || n.type === "group_status"), ...unique.values()]);
      } catch {
        setNotifications(realtimeItems);
      }
    })();
    // Chỉ tải lại khi trạng thái đăng nhập đổi; lời mời realtime đã có effect riêng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const respond = async (n, accepted) => {
    const key = getInviteKey(n);
    if (processingRef.current === key) return;
    processingRef.current = key;
    setProcessingId(key);
    try {
      if (n.type === "post") {
        await (accepted
          ? invitationApi.acceptFromProfilePost(n.postId, n.candidateId)
          : invitationApi.rejectFromProfilePost(n.postId, n.candidateId));
      } else {
        await (accepted ? invitationApi.accept(n.id) : invitationApi.decline(n.id));
      }
      setNotifications((prev) => prev.filter((x) => x.id !== n.id));
      if (n.invitationId || n.id) removeInvitation(n.invitationId || n.id);
      if (accepted) notify.success("Đã chấp nhận");
      else notify.info("Đã từ chối");
    } catch {
      notify.error(accepted ? "Chấp nhận thất bại" : "Từ chối thất bại");
    } finally {
      processingRef.current = null;
      setProcessingId(null);
    }
  };

  return {
    notifications,
    processingId,
    accept: (n) => respond(n, true),
    reject: (n) => respond(n, false),
    getNotificationId: getInviteKey,
  };
};
