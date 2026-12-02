import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import LoadingState from "@/shared/components/LoadingState";
import EditProfileModal from "@/features/profile/components/EditProfileModal";
import ProfileHeader from "@/features/profile/components/ProfileHeader";
import ProfileStats from "@/features/profile/components/ProfileStats";
import ProfileOverview from "@/features/profile/components/ProfileOverview";
import ProfileGroups from "@/features/profile/components/ProfileGroups";
import ProfileSettings from "@/features/profile/components/ProfileSettings";
import ProfilePostsTab from "@/features/profile/components/ProfilePostsTab";
import { notification } from "antd";
import { profileApi } from "@/features/profile/api/profileApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { useAuthStore } from "@/features/auth/store/authStore";
const ProfilePage = () => {
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const updateUserInfo = useAuthStore((state) => state.updateUserInfo);
  const role = useAuthStore((state) => state.role);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const navigate = useNavigate();
  const { userId: profileUserId } = useParams();
  const [profileData, setProfileData] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  // tab: overview | groups | settings
  const [activeTab, setActiveTab] = useState("overview");

  // Đã đăng nhập nhưng chưa có thông tin người dùng thì tải lại từ máy chủ.
  useEffect(() => {
    if (!isAuthenticated || userInfo) return;
    refreshUser().catch(() => {
      notification.error({
        message: t("fetchProfileFailed") || "Failed to fetch profile",
        description: t("pleaseLoginAgain") || "Please log in again.",
      });
      navigate("/login");
    });
  }, [isAuthenticated, userInfo, refreshUser, navigate, t]);

  // Fetch detailed profile data
  useEffect(() => {
    let mounted = true;
    const fetchProfileData = async () => {
      if (!isAuthenticated) return;
      try {
        setProfileLoading(true);
        setProfileData(null);
        const response = profileUserId
          ? await profileApi.getByUserId(profileUserId)
          : await profileApi.getMine();
        if (mounted) {
          setProfileData(response?.data || null);
        }
      } catch (error) {
        notification.error({
          message: t("fetchProfileFailed") || "Failed to fetch profile",
          description:
            getErrorMessage(error) ||
            t("pleaseTryAgain") ||
            "Please try again.",
        });
      } finally {
        if (mounted) setProfileLoading(false);
      }
    };
    fetchProfileData();
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, profileUserId]);

  const handleUpdateProfile = (updatedData) => {
    if (profileUserId) return;
    setProfileData(updatedData);
    if (updatedData.displayName) {
      const updatedUserInfo = {
        ...userInfo,
        name: updatedData.displayName,
        displayName: updatedData.displayName,
        skillsCompleted: updatedData.skillsCompleted,
      };
      updateUserInfo(updatedUserInfo);
    }
  };

  const isOwnProfile = !profileUserId || profileUserId === userInfo?.userId;
  const viewingOtherProfile = Boolean(
    profileUserId && profileUserId !== userInfo?.userId
  );
  const targetUserId = profileUserId || userInfo?.userId || "";
  const baseUser = viewingOtherProfile ? {} : userInfo || {};

  // Normalize skills from API: accept either string ("a, b, c") or array and always convert to array
  const normalizedSkills = profileData?.skills
    ? Array.isArray(profileData.skills)
      ? profileData.skills
      : profileData.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
    : [];

  const profile = {
    userId:
      profileData?.userId ||
      profileData?.id ||
      profileData?.userID ||
      targetUserId,
    name:
      profileData?.displayName ||
      baseUser?.name ||
      baseUser?.displayName ||
      (targetUserId ? "User" : "Unnamed"),
    email: profileData?.email || baseUser?.email || "",
    phone: profileData?.phone || null,
    gender: profileData?.gender || null,
    studentCode: profileData?.studentCode || null,
    role: profileData?.role || role || baseUser?.role || "Student",
    photoURL:
      profileData?.avatarUrl || baseUser?.photoURL || baseUser?.avatarUrl || "",
    skillsCompleted:
      profileData?.skillsCompleted ?? baseUser?.skillsCompleted ?? false,
    skills: normalizedSkills.length ? normalizedSkills : null,
    major: profileData?.majorName || "Software Engineering",
    majorId: profileData?.majorId || baseUser?.majorId || null,
    desiredPositionId:
      profileData?.desiredPositionId || baseUser?.desiredPositionId || null,
    desiredPositionName:
      profileData?.desiredPositionName ||
      profileData?.desiredPosition ||
      baseUser?.desiredPositionName ||
      null,
    university: "FPT University",
    joined: "Jan 2024",
    activeProjects: 1,
    completedProjects: 5,
    skillCount: normalizedSkills.length,
    portfolioUrl: profileData?.portfolioUrl || "",
  };

  if (profileLoading && !profileData) {
    return (
      <LoadingState
        message="Preparing your profile..."
        subtext="Hold on a second while we fetch your latest details."
      />
    );
  }

  return (
    <div className="bg-[#f9fafb] mt-16 md:mt-20 mb-24 md:mb-32">
      {/* HEADER */}
      <ProfileHeader profile={profile} isOwnProfile={isOwnProfile} />

      {/* CONTENT: stats + tabs */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 md:space-y-8 mt-6">
        {/* STAT CARDS */}
        <ProfileStats profile={profile} />

        {/* TABS HEADER */}
        <div className="mt-4 flex justify-start">
          <div className="inline-flex rounded-2xl bg-gray-100 px-1.5 py-1.5">
            {/* Overview */}
            <button
              onClick={() => setActiveTab("overview")}
              className={`px-6 py-2 text-sm font-medium rounded-xl transition ${
                activeTab === "overview"
                  ? "bg-white text-gray-900 shadow-sm border-gray-200"
                  : "bg-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              Overview
            </button>

            {/* My Groups */}
            <button
              onClick={() => setActiveTab("groups")}
              className={`px-6 py-2 text-sm font-medium rounded-xl transition ${
                activeTab === "groups"
                  ? "bg-white text-gray-900 shadow-sm border-gray-200"
                  : "bg-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              My Groups
            </button>

            {/* Posts */}
            <button
              onClick={() => setActiveTab("posts")}
              className={`px-6 py-2 text-sm font-medium rounded-xl transition ${
                activeTab === "posts"
                  ? "bg-white text-gray-900 shadow-sm border-gray-200"
                  : "bg-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              Posts
            </button>

            {/* Settings - Only show for own profile */}
            {isOwnProfile && (
              <button
                onClick={() => setActiveTab("settings")}
                className={`px-6 py-2 text-sm font-medium rounded-xl transition ${
                  activeTab === "settings"
                    ? "bg-white text-gray-900 shadow-sm border-gray-200"
                    : "bg-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                Settings
              </button>
            )}
          </div>
        </div>

        {/* TABS CONTENT */}
        <div className="bg-white rounded-2xl shadow-sm p-4 md:p-6">
          {activeTab === "overview" && <ProfileOverview profile={profile} />}
          {activeTab === "groups" &&
            (isOwnProfile ? (
              <ProfileGroups userId={profile.userId} />
            ) : (
              <div className="py-8 text-center text-sm text-gray-500">
                Group list is only visible on your own profile.
              </div>
            ))}
          {activeTab === "posts" && <ProfilePostsTab userId={profile.userId} />}
          {activeTab === "settings" && isOwnProfile && (
            <ProfileSettings profile={profile} onUpdate={handleUpdateProfile} />
          )}
        </div>
      </div>

      {isOwnProfile && (
        <EditProfileModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          profileData={profileData}
          onUpdate={handleUpdateProfile}
        />
      )}
    </div>
  );
};

export default ProfilePage;
