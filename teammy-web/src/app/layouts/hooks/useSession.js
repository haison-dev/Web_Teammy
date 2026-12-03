import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { notify } from "@/shared/feedback/feedbackStore";

/** Người dùng hiện tại, đăng xuất và đổi ngôn ngữ, dùng cho mọi layout. */
export const useSession = () => {
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const role = useAuthStore((state) => state.role);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const logout = useAuthStore((state) => state.logout);

  const signOut = (redirectTo = "/") => {
    try {
      logout();
    } finally {
      notify.info("Bạn đã đăng xuất.");
      navigate(redirectTo);
    }
  };

  return { userInfo, role, isAuthenticated, signOut };
};

/** Đường dẫn khi bấm vào một thông báo; null nếu thông báo không dẫn tới đâu. */
export const getNotificationLink = (notification) => {
  if (notification?.type === "moderation_report") return notification.role === "admin" ? "/admin/moderation" : "/moderator/reports/moderation";
  if (!notification?.groupId) return null;
  if (notification.type === "application") return "/my-group";
  if (notification.type === "group_activity") {
    if (notification.action === "GROUP_MENTOR_INVITATION_REMINDER") return "/mentor/invitations";
    if (notification.role === "mentor") return `/mentor/my-groups/${notification.groupId}`;
    return `/my-group/${notification.groupId}/workspace`;
  }
  return null;
};
