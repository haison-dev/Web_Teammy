import { useEffect, useState } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { isStaffRole } from "@/features/auth/utils/roleUtils";

/** Trang chủ: sinh viên chưa hoàn thiện hồ sơ (chưa có kỹ năng) phải hoàn thiện trước khi vào các trang khác. */
export const useHomePage = () => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const updateUserInfo = useAuthStore((state) => state.updateUserInfo);
  const role = useAuthStore((state) => state.role);
  const [showCompleteProfile, setShowCompleteProfile] = useState(false);

  useEffect(() => {
    if (userInfo && userInfo.skillsCompleted === false && !isStaffRole(role)) {
      setShowCompleteProfile(true);
    }
  }, [userInfo, role]);

  const handleProfileComplete = (updatedProfile) => {
    updateUserInfo({ ...updatedProfile, skillsCompleted: true });
    setShowCompleteProfile(false);
  };

  return {
    userInfo,
    showCompleteProfile,
    handleProfileComplete,
    closeCompleteProfile: () => setShowCompleteProfile(false),
  };
};
