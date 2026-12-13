import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useLoginModalStore } from "@/features/auth/store/loginModalStore";

/** Mở modal đăng nhập khi được chuyển tới kèm LOGIN_ROUTE_STATE (chưa đăng nhập), trừ khi vừa chủ động đăng xuất. */
export const useLoginFromRoute = () => {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const show = useLoginModalStore((s) => s.show);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    const { signedOut } = useLoginModalStore.getState();
    if (signedOut) useLoginModalStore.setState({ signedOut: false });
    if (!state?.login) return;
    // Đã đăng nhập thì useLoginForm sẽ chuyển trang ngay, mở modal chỉ làm kẹt cờ open.
    if (!signedOut && !isAuthenticated) show();
    // Xóa state để tải lại hoặc quay lại không tự mở modal lần nữa.
    navigate(pathname, { replace: true, state: null });
  }, [state, pathname, show, navigate, isAuthenticated]);
};
