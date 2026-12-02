import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { dashboardApi } from "@/features/dashboard/api/dashboardApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { topicApi } from "@/features/topics/api/topicApi";
import { useSemesterSelection } from "@/features/semesters/hooks/useSemesterSelection";
import { notify } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";

export const MODERATOR_STAT_CARDS = [
  { key: "totalGroups", fallback: "Total Groups", field: "totalGroups" },
  { key: "groupsMissingTopic", fallback: "Groups Missing Topic", field: "groupsWithoutTopic" },
  { key: "groupsMissingMember", fallback: "Groups Missing Member", field: "groupsWithoutMember" },
  { key: "studentsWithoutGroup", fallback: "Students Without Group", field: "studentsWithoutGroup" },
];

/** Trạng thái nhóm/đề tài → loại hiển thị ("success" | "warning" | "error" | "default"). */
export const GROUP_STATUS_TONE = { recruiting: "warning", active: "success", closed: "error" };
export const TOPIC_STATUS_TONE = { open: "success", closed: "error" };

/**
 * Dashboard moderator: chỉ số theo học kỳ, 5 nhóm và 5 đề tài gần đây.
 * Nhóm: { name, topic.title, mentor.displayName, currentMembers, maxMembers, status }.
 * Đề tài: { title, majorName, mentors: [{ mentorName }], status }.
 */
export const useModeratorDashboard = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [groups, setGroups] = useState([]);
  const [topics, setTopics] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const { semesters, selectedSemesterId, setSelectedSemesterId } = useSemesterSelection({
    onError: () => notify.error(t("error") || "Error", t("failedToFetchSemesters") || "Failed to fetch semesters"),
  });

  useEffect(() => {
    setLoadingGroups(true);
    groupApi
      .list()
      .then((response) => response?.data && setGroups(response.data.slice(0, 5)))
      .catch((error) => logger.error("Failed to fetch groups:", error))
      .finally(() => setLoadingGroups(false));

    setLoadingTopics(true);
    topicApi
      .list({ pageSize: 5 })
      .then((response) => {
        if (!response?.data) return;
        const data = Array.isArray(response.data) ? response.data : response.data.items || [];
        setTopics(data.slice(0, 5));
      })
      .catch((error) => logger.error("Failed to fetch topics:", error))
      .finally(() => setLoadingTopics(false));
  }, []);

  useEffect(() => {
    if (!selectedSemesterId) return;
    (async () => {
      setLoading(true);
      try {
        const response = await dashboardApi.getModeratorStats({ semesterId: selectedSemesterId });
        if (response?.data) setDashboardData(response.data);
      } catch {
        notify.error(t("error"), "Failed to load dashboard statistics");
      } finally {
        setLoading(false);
      }
    })();
    // Tải lại khi đổi học kỳ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSemesterId]);

  return {
    loading,
    semesters,
    selectedSemesterId,
    setSelectedSemesterId,
    cards: MODERATOR_STAT_CARDS.map((card) => ({
      key: card.key,
      title: t(card.key) || card.fallback,
      value: dashboardData?.[card.field] ?? 0,
    })),
    groups,
    loadingGroups,
    topics,
    loadingTopics,
  };
};
