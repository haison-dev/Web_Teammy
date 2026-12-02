// ProtectedRoute.jsx
import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { normalizeRole, toRoleList } from "@/features/auth/utils/roleUtils";

// Hoàn thiện hồ sơ của sinh viên được kiểm tra trong MainLayout (useProfileGate), không chuyển hướng ở đây.
const ProtectedRoute = ({ allowedRoles = [] }) => {
  const role = useAuthStore((state) => state.role);

  const userRoles = toRoleList(role);

  if (userRoles.length === 0)
    return <Navigate to="/login" replace />;

  const allowed = allowedRoles.map(normalizeRole);

  const ok = userRoles.some((r) => allowed.includes(r));
  if (!ok) return <Navigate to="/unauthorize" replace />;

  return <Outlet />;
};

export default ProtectedRoute;
