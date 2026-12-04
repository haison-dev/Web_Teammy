import { useEffect } from "react";
import { Navigate, useNavigate, useLocation } from "react-router-dom";
import { ROUTER_URL } from "@/shared/constants/routes";
import { useAuthStore } from "@/features/auth/store/authStore";
import { normalizeRole } from "@/features/auth/utils/roleUtils";

const RoleBasedRedirect = ({ children }) => {
  const role = useAuthStore((state) => state.role);
  const mustChangePassword = useAuthStore((state) => state.userInfo?.mustChangePassword);
  // Admin có business.view xem được trang nghiệp vụ /moderator/* (chỉ đọc); từng trang vẫn do ProtectedRoute chặn theo quyền.
  const canViewBusiness = useAuthStore((state) => Boolean(state.userInfo?.permissions?.includes("business.view")));
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const userRole = normalizeRole(role);
    const currentPath = location.pathname;
    if (mustChangePassword || currentPath === ROUTER_URL.COMMON.FIRST_PASSWORD_CHANGE) return;

    const roleRedirects = {
      admin: {
        allowedPaths: canViewBusiness ? ["/admin", "/profile", "/moderator"] : ["/admin", "/profile"],
        defaultPath: "/admin/dashboard",
      },
      moderator: {
        allowedPaths: ["/moderator", "/profile"],
        defaultPath: "/moderator/dashboard",
      },
      mentor: {
        allowedPaths: ["/mentor", "/profile"],
        defaultPath: "/mentor/dashboard",
      },
    };

    const roleConfig = roleRedirects[userRole];

    if (roleConfig) {
      const isAllowed = roleConfig.allowedPaths.some((path) =>
        currentPath.startsWith(path)
      );

      if (!isAllowed && currentPath !== "/login" && currentPath !== "/") {
        navigate(roleConfig.defaultPath, { replace: true });
      }
    }
  }, [role, location.pathname, navigate, mustChangePassword, canViewBusiness]);

  if (mustChangePassword && location.pathname !== ROUTER_URL.COMMON.FIRST_PASSWORD_CHANGE)
    return <Navigate to={ROUTER_URL.COMMON.FIRST_PASSWORD_CHANGE} replace />;

  return children;
};

export default RoleBasedRedirect;
