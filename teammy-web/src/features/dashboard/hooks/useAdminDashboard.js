import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { dashboardApi } from "@/features/dashboard/api/dashboardApi";
import { userApi } from "@/features/users/api/userApi";
import { useSemesterSelection } from "@/features/semesters/hooks/useSemesterSelection";
import { notify } from "@/shared/feedback/feedbackStore";

/** Các ô thống kê: { key (khóa dịch), fallback, field trong dữ liệu dashboard }. */
export const ADMIN_STAT_CARDS = [
  { key: "totalUsers", fallback: "Total Users", field: "totalUsers" },
  { key: "activeUsers7d", fallback: "Active Users (7d)", field: "activeUsers" },
  { key: "totalGroups", fallback: "Total Groups", field: "totalGroups" },
  { key: "groupsWithMentor", fallback: "Groups with Mentor", field: "recruitingGroups" },
  { key: "totalTopics", fallback: "Total Topics", field: "totalTopics" },
  { key: "openTopics", fallback: "Open Topics", field: "openTopics" },
  { key: "totalPosts", fallback: "Total Posts", field: "totalPosts" },
  { key: "groupPosts", fallback: "Group Posts", field: "groupPosts" },
  { key: "profilePosts", fallback: "Profile Posts", field: "profilePosts" },
];

/**
 * Dashboard admin theo học kỳ: các chỉ số tổng và số liệu theo chuyên ngành (dùng cho biểu đồ).
 * cards: [{ key, title, value }]; majorsData: [{ name, studentCount, studentsWithoutGroup, groupCount }].
 */
export const useAdminDashboard = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [majorsData, setMajorsData] = useState([]);
  const { semesters, selectedSemesterId, setSelectedSemesterId } = useSemesterSelection({
    onError: () => notify.error(t("error") || "Error", t("failedToFetchSemesters") || "Failed to fetch semesters"),
  });

  useEffect(() => {
    if (!selectedSemesterId) return;
    (async () => {
      setLoading(true);
      try {
        const response = await dashboardApi.getAdminStats({ semesterId: selectedSemesterId });
        if (response?.data) setDashboardData(response.data);
      } catch {
        notify.error(t("error") || "Error", "Failed to load dashboard statistics");
      } finally {
        setLoading(false);
      }
    })();
    userApi
      .getMajorStats({ semesterId: selectedSemesterId })
      .then((response) => {
        const stats = Array.isArray(response?.data) ? response.data : [];
        setMajorsData(
          stats
            .map((major) => ({
              name: major.majorName || "Unknown",
              studentCount: major.studentCount ?? 0,
              studentsWithoutGroup: major.studentsWithoutGroup ?? 0,
              groupCount: major.groupCount ?? 0,
            }))
            .filter((x) => x.studentCount > 0 || x.studentsWithoutGroup > 0 || x.groupCount > 0)
            .sort((a, b) => b.studentCount - a.studentCount),
        );
      })
      .catch(() => setMajorsData([]));
    // Tải lại khi đổi học kỳ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSemesterId]);

  return {
    loading,
    semesters,
    selectedSemesterId,
    setSelectedSemesterId,
    cards: ADMIN_STAT_CARDS.map((card) => ({
      key: card.key,
      title: t(card.key) || card.fallback,
      value: dashboardData?.[card.field] || 0,
    })),
    majorsData,
  };
};
