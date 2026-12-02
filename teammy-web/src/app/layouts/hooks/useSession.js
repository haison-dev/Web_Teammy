import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useLanguageStore } from "@/shared/stores/languageStore";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { notify } from "@/shared/feedback/feedbackStore";

/** Người dùng hiện tại, đăng xuất và đổi ngôn ngữ, dùng cho mọi layout. */
export const useSession = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const role = useAuthStore((state) => state.role);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const logout = useAuthStore((state) => state.logout);
  const language = useLanguageStore((state) => state.language);
  const toggleLanguage = useLanguageStore((state) => state.toggleLanguage);

  const signOut = (redirectTo = "/") => {
    try {
      logout();
    } finally {
      notify.info(t("loggedOut") || "You have logged out.");
      navigate(redirectTo);
    }
  };

  return { userInfo, role, isAuthenticated, language, toggleLanguage, signOut };
};

/** Đường dẫn khi bấm vào một thông báo; null nếu thông báo không dẫn tới đâu. */
export const getNotificationLink = (notification) =>
  notification?.type === "application" && notification.groupId
    ? `/my-groups?tab=applications&groupId=${notification.groupId}`
    : null;
