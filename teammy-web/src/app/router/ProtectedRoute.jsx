// ProtectedRoute.jsx
import { Navigate, Outlet } from "react-router-dom";
import { LOGIN_ROUTE_STATE, ROUTER_URL } from "@/shared/constants/routes";
import { useAuthStore } from "@/features/auth/store/authStore";
import { normalizeRole, toRoleList } from "@/features/auth/utils/roleUtils";

// Hoàn thiện hồ sơ của sinh viên được kiểm tra trong MainLayout (useProfileGate), không chuyển hướng ở đây.
// allowedRoles chia khu vực theo vai trò; permission (tùy chọn) chặn thêm theo quyền, chỉ cần có một trong các quyền.
// rolePermissions (tùy chọn): vai trò được vào khu vực của vai trò khác khi có quyền riêng, vd. { admin: "business.view" }.
const ProtectedRoute = ({ allowedRoles = [], permission, rolePermissions = {} }) => {
  const role = useAuthStore((state) => state.role);
  const permissions = useAuthStore((state) => state.userInfo?.permissions);

  const userRoles = toRoleList(role);

  if (userRoles.length === 0)
    return <Navigate to={ROUTER_URL.COMMON.HOME} state={LOGIN_ROUTE_STATE} replace />;

  const allowed = allowedRoles.map(normalizeRole);

  const ok = userRoles.some((r) => allowed.includes(r)
    && (!rolePermissions[r] || [].concat(rolePermissions[r]).some((key) => permissions?.includes(key))));
  if (!ok) return <Navigate to="/unauthorize" replace />;

  const required = permission ? [].concat(permission) : [];
  if (required.length > 0 && !required.some((key) => permissions?.includes(key)))
    return <Navigate to="/unauthorize" replace />;

  return <Outlet />;
};

export default ProtectedRoute;
