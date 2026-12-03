import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "@/features/auth/api/authApi";
import { useAuthStore } from "@/features/auth/store/authStore";
import { confirm, notify } from "@/shared/feedback/feedbackStore";
import { getErrorMessage } from "@/shared/api/apiError";
import { ROUTER_URL } from "@/shared/constants/routes";

export function useLogoutAll() {
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);

  async function logoutAll() {
    if (pending || !await confirm({
      title: "Đăng xuất mọi thiết bị",
      content: "Bạn sẽ phải đăng nhập lại trên thiết bị này và các thiết bị khác.",
      okText: "Đăng xuất",
    })) return;

    setPending(true);
    try {
      await authApi.logoutAll();
      logout();
      navigate(ROUTER_URL.COMMON.LOGIN, { replace: true });
    } catch (error) {
      notify.error("Không thể đăng xuất", getErrorMessage(error, "Vui lòng thử lại."));
      setPending(false);
    }
  }

  return { pending, logoutAll };
}
