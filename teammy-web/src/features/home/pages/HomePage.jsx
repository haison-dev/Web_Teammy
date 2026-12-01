import React, { useState, useEffect } from "react";
import HeroSection from "@/features/home/components/HeroSection";
import FeaturesSection from "@/features/home/components/FeaturesSection";
import CompleteProfileModal from "@/features/profile/components/CompleteProfileModal";
import { useAuthStore } from "@/features/auth/store/authStore";
import { isStaffRole } from "@/features/auth/utils/roleUtils";

const HomePage = () => {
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
    updateUserInfo({
      ...updatedProfile,
      skillsCompleted: true,
    });
    setShowCompleteProfile(false);
  };

  return (
    <div className="w-full">
      <HeroSection />
      <FeaturesSection />

      <CompleteProfileModal
        isOpen={showCompleteProfile}
        profileData={userInfo}
        onComplete={handleProfileComplete}
        onClose={() => setShowCompleteProfile(false)}
      />
    </div>
  );
};

export default HomePage;
