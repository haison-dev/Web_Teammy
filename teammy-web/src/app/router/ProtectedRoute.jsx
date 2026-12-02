// ProtectedRoute.jsx
import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { isStaffRole, normalizeRole, toRoleList } from "@/features/auth/utils/roleUtils";

const ProtectedRoute = ({ allowedRoles = [], requiresProfile = false }) => {
  const role = useAuthStore((state) => state.role);
  const userInfo = useAuthStore((state) => state.userInfo);

  const userRoles = toRoleList(role);

  if (userRoles.length === 0)
    return <Navigate to="/login" replace />;

  const allowed = allowedRoles.map(normalizeRole);

  const ok = userRoles.some((r) => allowed.includes(r));
  if (!ok) return <Navigate to="/unauthorize" replace />;

  // Check profile completion if required
  const needsProfileComplete =
    requiresProfile && !isStaffRole(role) && !userInfo?.skillsCompleted;

  // If student needs to complete profile, redirect to home
  // (Home component will show the modal)
  if (needsProfileComplete) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
