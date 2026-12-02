import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { profileApi } from "@/features/profile/api/profileApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

export const PROFILE_TABS = ["overview", "groups", "posts", "settings"];

const toSkillList = (skills) =>
  Array.isArray(skills) ? skills : typeof skills === "string" ? skills.split(",").map((s) => s.trim()).filter(Boolean) : [];

/**
 * Trang hồ sơ: của mình (/profile) hoặc người khác (/profile/:userId, /mentor/profile/:userId).
 * profile là dữ liệu đã chuẩn hóa để hiển thị; tab "settings" chỉ có ở hồ sơ của mình.
 */
export const useProfilePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const updateUserInfo = useAuthStore((state) => state.updateUserInfo);
  const role = useAuthStore((state) => state.role);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { userId: profileUserId } = useParams();
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  // Đã đăng nhập nhưng chưa có thông tin người dùng thì tải lại từ máy chủ.
  useEffect(() => {
    if (!isAuthenticated || userInfo) return;
    refreshUser().catch(() => {
      notify.error(t("fetchProfileFailed") || "Failed to fetch profile", t("pleaseLoginAgain") || "Please log in again.");
      navigate("/login");
    });
  }, [isAuthenticated, userInfo, refreshUser, navigate, t]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let mounted = true;
    setProfileLoading(true);
    setProfileData(null);
    (profileUserId ? profileApi.getByUserId(profileUserId) : profileApi.getMine())
      .then((response) => mounted && setProfileData(response?.data || null))
      .catch((error) =>
        notify.error(t("fetchProfileFailed") || "Failed to fetch profile", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again."),
      )
      .finally(() => mounted && setProfileLoading(false));
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, profileUserId]);

  /** Gọi sau khi lưu hồ sơ của mình: cập nhật dữ liệu trang và thông tin người dùng đang đăng nhập. */
  const applyUpdate = (updatedData) => {
    if (profileUserId) return;
    setProfileData(updatedData);
    if (updatedData.displayName) {
      updateUserInfo({
        ...userInfo,
        name: updatedData.displayName,
        displayName: updatedData.displayName,
        skillsCompleted: updatedData.skillsCompleted,
      });
    }
  };

  const isOwnProfile = !profileUserId || profileUserId === userInfo?.userId;

  // Giữ nguyên tham chiếu giữa các lần render: các hook nhận profile (như useProfileSettings) có effect phụ thuộc vào nó.
  const profile = useMemo(() => {
    const targetUserId = profileUserId || userInfo?.userId || "";
    const baseUser = isOwnProfile ? userInfo || {} : {};
    const skills = toSkillList(profileData?.skills);
    return {
    userId: profileData?.userId || profileData?.id || profileData?.userID || targetUserId,
    name: profileData?.displayName || baseUser?.name || baseUser?.displayName || (targetUserId ? "User" : "Unnamed"),
    email: profileData?.email || baseUser?.email || "",
    phone: profileData?.phone || null,
    gender: profileData?.gender || null,
    studentCode: profileData?.studentCode || null,
    role: profileData?.role || role || baseUser?.role || "Student",
    photoURL: profileData?.avatarUrl || baseUser?.photoURL || baseUser?.avatarUrl || "",
    skillsCompleted: profileData?.skillsCompleted ?? baseUser?.skillsCompleted ?? false,
    skills: skills.length ? skills : null,
    major: profileData?.majorName || "Software Engineering",
    majorId: profileData?.majorId || baseUser?.majorId || null,
    desiredPositionId: profileData?.desiredPositionId || baseUser?.desiredPositionId || null,
    desiredPositionName: profileData?.desiredPositionName || profileData?.desiredPosition || baseUser?.desiredPositionName || null,
    skillCount: skills.length,
    portfolioUrl: profileData?.portfolioUrl || "",
    };
  }, [profileData, profileUserId, userInfo, isOwnProfile, role]);

  return {
    loading: profileLoading && !profileData,
    profile,
    isOwnProfile,
    activeTab,
    setActiveTab,
    applyUpdate,
    /** Nhắn tin cho người đang xem (đường dẫn theo khu vực mentor hoặc sinh viên). */
    messageUser: () =>
      navigate(location.pathname.startsWith("/mentor") ? `/mentor/messages/${profile.userId}` : `/messages/${profile.userId}`),
  };
};

/**
 * Nhóm hiển thị ở tab "groups" của hồ sơ. Lưu ý: API hiện chỉ có danh sách nhóm của người đang đăng nhập,
 * nên tab này chỉ dùng cho hồ sơ của mình.
 */
export const useProfileGroups = (userId) => {
  const navigate = useNavigate();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    groupApi
      .listMine()
      .then((response) => {
        const data = response?.data || [];
        const list = Array.isArray(data) ? data : data?.items || [];
        setGroups(
          list.map((g, idx) => ({
            id: g.id || g.groupId || idx,
            name: g.name || g.groupName || "Project",
            role: g.role || g.memberRole || "",
            status: g.status || "Active",
            progress: g.progress || g.projectProgress || 0,
            workspaceId: g.workspaceId || g.workspaceID || g.workspace?.id,
          })),
        );
      })
      .catch(() => setGroups([]))
      .finally(() => setLoading(false));
  }, [userId]);

  return { groups, loading, openGroup: (groupId) => navigate(`/my-group/${groupId}`) };
};

/** Bài giới thiệu bản thân của một người (tab "posts"). */
export const useProfilePosts = (userId) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    profilePostApi
      .list()
      .then((response) => {
        const all = Array.isArray(response?.data) ? response.data : [];
        setPosts(all.filter((post) => (post.user?.userId || post.userId) === userId));
      })
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, [userId]);

  return { posts, loading };
};
