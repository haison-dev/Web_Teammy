import { useQuery } from "@tanstack/react-query";
import { dashboardQueries } from "@/features/dashboard/api/dashboardQueries";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { topicQueries } from "@/features/topics/api/topicQueries";
import { useSemesterSelection } from "@/features/semesters/hooks/useSemesterSelection";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify } from "@/shared/feedback/feedbackStore";

export const MODERATOR_STAT_CARDS = [
  { key: "totalGroups", title: "Tổng số nhóm", field: "totalGroups" },
  { key: "groupsMissingTopic", title: "Nhóm chưa có đề tài", field: "groupsWithoutTopic" },
  { key: "groupsMissingMember", title: "Nhóm thiếu thành viên", field: "groupsWithoutMember" },
  { key: "studentsWithoutGroup", title: "Sinh viên chưa có nhóm", field: "studentsWithoutGroup" },
];

/** Trạng thái nhóm/đề tài → loại hiển thị ("success" | "info" | "warning" | "default"). */
export const GROUP_STATUS_TONE = { recruiting: "success", active: "info", pending_close: "warning", closed: "default" };
export const TOPIC_STATUS_TONE = { open: "success", closed: "default" };

const RECENT_TOPICS_PARAMS = { pageSize: 5 };

/**
 * Dashboard moderator: chỉ số theo học kỳ, 5 nhóm và 5 đề tài gần đây.
 * Nhóm: { name, topic.title, mentor.displayName, currentMembers, maxMembers, status }.
 * Đề tài: { title, majorName, mentors: [{ mentorName }], status }.
 */
export const useModeratorDashboard = () => {
  const { semesters, selectedSemesterId, setSelectedSemesterId } = useSemesterSelection({
    onError: () => notify.error("Lỗi", "Không thể tải danh sách học kỳ"),
  });

  const statsQuery = useQuery(dashboardQueries.moderator(selectedSemesterId));
  useQueryError(statsQuery.error, () => notify.error("Lỗi", "Không tải được số liệu tổng quan."));
  // Danh sách nhóm dùng chung bộ đệm với trang Quản lý nhóm.
  const groupsQuery = useQuery({ ...groupQueries.list(), select: (list) => list.slice(0, 5) });
  const topicsQuery = useQuery({ ...topicQueries.list(RECENT_TOPICS_PARAMS), select: (list) => list.slice(0, 5) });

  return {
    loading: !selectedSemesterId || statsQuery.isLoading,
    semesters,
    selectedSemesterId,
    setSelectedSemesterId,
    cards: MODERATOR_STAT_CARDS.map((card) => ({ key: card.key, title: card.title, value: statsQuery.data?.[card.field] ?? 0 })),
    groups: groupsQuery.data ?? [],
    loadingGroups: groupsQuery.isLoading,
    topics: topicsQuery.data ?? [],
    loadingTopics: topicsQuery.isLoading,
  };
};
