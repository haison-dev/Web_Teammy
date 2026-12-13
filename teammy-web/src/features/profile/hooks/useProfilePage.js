import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { LOGIN_ROUTE_STATE, ROUTER_URL } from "@/shared/constants/routes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { profileKeys, profileQueries } from "@/features/profile/api/profileQueries";
import { mentorKeys } from "@/features/mentors/api/mentorQueries";
import { authKeys } from "@/features/auth/api/authQueries";
import { postQueries } from "@/features/posts/api/postQueries";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { isStaffRole, normalizeRole, toStaff } from "@/features/profile/utils/staffProfile";

export const PROFILE_TABS = ["overview", "groups", "posts", "settings"];

const toSkillList = (skills) =>
  Array.isArray(skills) ? skills : typeof skills === "string" ? skills.split(",").map((s) => s.trim()).filter(Boolean) : [];

/**
 * Trang hồ sơ: của mình (/profile) hoặc người khác (/profile/:userId, /mentor/profile/:userId).
 * profile là dữ liệu đã chuẩn hóa để hiển thị; tab "settings" chỉ có ở hồ sơ của mình.
 */
export const useProfilePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const updateUserInfo = useAuthStore((state) => state.updateUserInfo);
  const role = useAuthStore((state) => state.role);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { userId: profileUserId } = useParams();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");

  // Đã đăng nhập nhưng chưa có thông tin người dùng thì tải lại từ máy chủ.
  useEffect(() => {
    if (!isAuthenticated || userInfo) return;
    refreshUser().catch(() => {
      notify.error("Không tải được hồ sơ", "Vui lòng đăng nhập lại.");
      navigate(ROUTER_URL.COMMON.HOME, { state: LOGIN_ROUTE_STATE });
    });
  }, [isAuthenticated, userInfo, refreshUser, navigate]);

  // Hồ sơ đang xem (lưu đệm theo người; xem lại không tải lại).
  const profileOptions = profileUserId ? profileQueries.byUser(profileUserId) : profileQueries.mine();
  const profileQuery = useQuery({ ...profileOptions, enabled: isAuthenticated });
  useQueryError(profileQuery.error, (error) => notify.error("Không tải được hồ sơ", getErrorMessage(error) || "Vui lòng thử lại."));
  const profileData = profileQuery.data ?? null;

  /** Gọi sau khi lưu hồ sơ của mình: cập nhật dữ liệu trang và thông tin người dùng đang đăng nhập. */
  const applyUpdate = (updatedData) => {
    if (profileUserId) return;
    queryClient.setQueryData(profileKeys.mine(), updatedData);
    // Hồ sơ xem nhanh / xem theo id của chính mình cũng đổi.
    if (userInfo?.userId) queryClient.invalidateQueries({ queryKey: profileKeys.byUser(userInfo.userId) });
    // Tên, ảnh, hồ sơ giảng viên hiện ở header và danh bạ mentor.
    queryClient.invalidateQueries({ queryKey: authKeys.me() });
    queryClient.invalidateQueries({ queryKey: mentorKeys.all() });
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
    // Vai trò lấy từ hồ sơ đang xem; chỉ dùng vai trò của mình khi xem hồ sơ của chính mình.
    role: normalizeRole(profileData?.role || (isOwnProfile ? role || baseUser?.role : "")),
    isStaff: isStaffRole(profileData?.role || (isOwnProfile ? role || baseUser?.role : "")),
    staff: toStaff(profileData?.staff),
    photoURL: profileData?.avatarUrl || baseUser?.photoURL || baseUser?.avatarUrl || "",
    skillsCompleted: profileData?.skillsCompleted ?? baseUser?.skillsCompleted ?? false,
    skills: skills.length ? skills : null,
    major: profileData?.majorName || "",
    majorId: profileData?.majorId || baseUser?.majorId || null,
    desiredPositionId: profileData?.desiredPositionId || baseUser?.desiredPositionId || null,
    desiredPositionName: profileData?.desiredPositionName || profileData?.desiredPosition || baseUser?.desiredPositionName || null,
    skillCount: skills.length,
    portfolioUrl: profileData?.portfolioUrl || "",
    };
  }, [profileData, profileUserId, userInfo, isOwnProfile, role]);

  return {
    loading: profileQuery.isLoading,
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
  // Dùng chung bộ đệm "nhóm của tôi" với các trang nhóm.
  const query = useQuery({
    ...groupQueries.mine(),
    enabled: Boolean(userId),
    select: (list) =>
      list.map((g, idx) => ({
        id: g.id || g.groupId || idx,
        name: g.name || g.groupName || "Project",
        role: g.role || g.memberRole || "",
        status: g.status || "Active",
        progress: g.progress || g.projectProgress || 0,
        workspaceId: g.workspaceId || g.workspaceID || g.workspace?.id,
      })),
  });

  return { groups: query.data ?? [], loading: query.isLoading && Boolean(userId), openGroup: (groupId) => navigate(`/my-group/${groupId}`) };
};

/** Bài giới thiệu bản thân của một người (tab "posts"). */
export const useProfilePosts = (userId) => {
  // Lọc từ bộ đệm bài đăng của diễn đàn (bài cá nhân của người này).
  const query = useQuery({
    ...postQueries.list(),
    enabled: Boolean(userId),
    select: (all) => all.filter((post) => post.type === "individual" && (post.user?.userId || post.userId) === userId),
  });

  return { posts: query.data ?? [], loading: query.isLoading && Boolean(userId) };
};
