import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { profileQueries } from "@/features/profile/api/profileQueries";
import { normalizeSkillTokens } from "@/features/profile/utils/skillRoleUtils";
import { isStaffRole, normalizeRole, toStaff } from "@/features/profile/utils/staffProfile";

/**
 * Hồ sơ rút gọn của một người để xem nhanh trong hộp thoại (vd. người ứng tuyển vào nhóm).
 * userId rỗng thì không tải. Trả về đường dẫn hồ sơ đầy đủ và trang nhắn tin theo khu vực đang đứng (mentor / sinh viên).
 */
export const useProfilePreview = (userId) => {
  const { pathname } = useLocation();
  const query = useQuery(profileQueries.byUser(userId));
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
          skillLevels: data.skillLevels || {},
          portfolioUrl: data.portfolioUrl,
          role: normalizeRole(data.role),
          isStaff: isStaffRole(data.role),
          staff: toStaff(data.staff),
        }
      : null,
    profilePath: isMentorArea ? `/mentor/profile/${userId}` : `/profile/${userId}`,
    messagePath: isMentorArea ? `/mentor/messages/${userId}` : `/messages/${userId}`,
  };
};
