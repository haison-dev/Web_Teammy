import { useEffect, useState } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { isStaffRole } from "@/features/auth/utils/roleUtils";

/**
 * Chặn các trang của sinh viên cho tới khi hoàn thiện hồ sơ (chưa có kỹ năng: skillsCompleted === false).
 * Khi cần, form hoàn thiện hồ sơ tự mở; đóng form ("Later") thì trang hiện lời nhắc kèm nút mở lại.
 *
 * enabled: chỉ bật ở các route yêu cầu hồ sơ (MainLayout requireProfile).
 */
export const useProfileGate = (enabled) => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const role = useAuthStore((state) => state.role);
  const updateUserInfo = useAuthStore((state) => state.updateUserInfo);
  const needsProfile = Boolean(enabled && userInfo && !isStaffRole(role) && !userInfo.skillsCompleted);
  const [formOpen, setFormOpen] = useState(needsProfile);

  useEffect(() => {
    if (needsProfile) setFormOpen(true);
  }, [needsProfile]);

  const complete = (updatedProfile) => {
    updateUserInfo({ ...updatedProfile, skillsCompleted: true });
    setFormOpen(false);
  };

  return {
    userInfo,
    needsProfile,
    formOpen,
    openForm: () => setFormOpen(true),
    closeForm: () => setFormOpen(false),
    complete,
  };
};
