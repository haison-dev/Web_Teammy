import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "@/features/auth/api/authApi";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getHomePath } from "@/features/auth/utils/roleUtils";
import { getErrorMessage } from "@/shared/api/apiError";
import { ROUTER_URL } from "@/shared/constants/routes";
import { notify } from "@/shared/feedback/feedbackStore";

export function useFirstPasswordChange() {
  const navigate = useNavigate();
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const logout = useAuthStore((state) => state.logout);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const currentPassword = values.get("currentPassword");
    const newPassword = values.get("newPassword");
    if (newPassword !== values.get("confirmPassword")) {
      setError("Mật khẩu nhập lại chưa khớp.");
      return;
    }

    setError("");
    setBusy(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      const user = await refreshUser();
      notify.success("Đã đổi mật khẩu.");
      navigate(getHomePath(user.role), { replace: true });
    } catch (failure) {
      setError(getErrorMessage(failure, "Không thể đổi mật khẩu. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    logout();
    navigate(ROUTER_URL.COMMON.LOGIN, { replace: true });
  }

  return { busy, error, submit, signOut };
}
