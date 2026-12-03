import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { dashboardQueries } from "@/features/dashboard/api/dashboardQueries";
import { useSemesterSelection } from "@/features/semesters/hooks/useSemesterSelection";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify } from "@/shared/feedback/feedbackStore";

/** Các ô thống kê: { key (khóa dịch), fallback, field trong dữ liệu dashboard }. */
export const ADMIN_STAT_CARDS = [
  { key: "totalUsers", title: "Tổng Người Dùng", field: "totalUsers" },
  { key: "activeUsers7d", title: "Người Dùng Hoạt Động (7 ngày)", field: "activeUsers" },
  { key: "totalGroups", title: "Tổng Nhóm", field: "totalGroups" },
  { key: "groupsWithMentor", title: "Nhóm Có Giáo Viên Hướng Dẫn", field: "recruitingGroups" },
  { key: "totalTopics", title: "Tổng Số Chủ Đề", field: "totalTopics" },
  { key: "openTopics", title: "Chủ Đề Mở", field: "openTopics" },
  { key: "totalPosts", title: "Tổng Số Bài Đăng", field: "totalPosts" },
  { key: "groupPosts", title: "Bài Đăng Nhóm", field: "groupPosts" },
  { key: "profilePosts", title: "Bài Đăng Cá Nhân", field: "profilePosts" },
];

/**
 * Dashboard admin theo học kỳ: các chỉ số tổng và số liệu theo chuyên ngành (dùng cho biểu đồ).
 * cards: [{ key, title, value }]; majorsData: [{ name, studentCount, studentsWithoutGroup, groupCount }].
 * Dữ liệu lưu đệm theo học kỳ: đổi qua lại giữa các học kỳ không tải lại.
 */
export const useAdminDashboard = () => {
  const { semesters, selectedSemesterId, setSelectedSemesterId } = useSemesterSelection({
    onError: () => notify.error("Lỗi", "Không thể tải danh sách học kỳ"),
  });

  const statsQuery = useQuery(dashboardQueries.admin(selectedSemesterId));
  useQueryError(statsQuery.error, () => notify.error("Lỗi", "Failed to load dashboard statistics"));
  const majorStatsQuery = useQuery(dashboardQueries.majorStats(selectedSemesterId));

  const majorsData = useMemo(
    () =>
      (majorStatsQuery.data ?? [])
        .map((major) => ({
          name: major.majorName || "Unknown",
          studentCount: major.studentCount ?? 0,
          studentsWithoutGroup: major.studentsWithoutGroup ?? 0,
          groupCount: major.groupCount ?? 0,
        }))
        .filter((x) => x.studentCount > 0 || x.studentsWithoutGroup > 0 || x.groupCount > 0)
        .sort((a, b) => b.studentCount - a.studentCount),
    [majorStatsQuery.data],
  );

  return {
    // Chưa có học kỳ hoặc đang tải lần đầu.
    loading: !selectedSemesterId || statsQuery.isLoading,
    semesters,
    selectedSemesterId,
    setSelectedSemesterId,
    cards: ADMIN_STAT_CARDS.map((card) => ({ key: card.key, title: card.title, value: statsQuery.data?.[card.field] || 0 })),
    majorsData,
  };
};
