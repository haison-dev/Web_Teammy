import { useLocation } from "react-router-dom";
import { profileApi } from "@/features/profile/api/profileApi";
import { normalizeSkillTokens } from "@/features/profile/utils/skillRoleUtils";
import { useApiQuery } from "@/shared/hooks/useApiQuery";

/**
 * Hồ sơ rút gọn của một người để xem nhanh trong hộp thoại (vd. người ứng tuyển vào nhóm).
 * userId rỗng thì không tải. Trả về đường dẫn hồ sơ đầy đủ và trang nhắn tin theo khu vực đang đứng (mentor / sinh viên).
 */
export const useProfilePreview = (userId) => {
  const { pathname } = useLocation();
  const query = useApiQuery(() => profileApi.getByUserId(userId), { queryKey: userId || "", enabled: Boolean(userId) });
  const data = query.data;
  const isMentorArea = pathname.startsWith("/mentor");

  return {
    loading: query.isLoading,
    failed: Boolean(query.error),
    profile: data
      ? {
          name: data.displayName,
          email: data.email,
          avatarUrl: data.avatarUrl,
          major: data.majorName,
          position: data.desiredPositionName,
          studentCode: data.studentCode,
          skills: normalizeSkillTokens(data.skills),
          portfolioUrl: data.portfolioUrl,
        }
      : null,
    profilePath: isMentorArea ? `/mentor/profile/${userId}` : `/profile/${userId}`,
    messagePath: isMentorArea ? `/mentor/messages/${userId}` : `/messages/${userId}`,
  };
};
