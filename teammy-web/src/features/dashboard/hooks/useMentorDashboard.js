import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { feedbackQueries } from "@/features/feedback/api/feedbackQueries";
import { describeActivity } from "@/features/groups/utils/activityText";

/** Đếm tổng số phản hồi từ nhiều dạng phân trang khác nhau. */
const extractFeedbackCount = (payload) => {
  if (!payload) return 0;
  const total =
    payload?.totalItems || payload?.total || payload?.totalCount || payload?.page?.totalElements || payload?.meta?.total || 0;
  if (Number(total)) return Number(total);
  if (Array.isArray(payload?.data)) return payload.data.length;
  if (Array.isArray(payload?.items)) return payload.items.length;
  if (Array.isArray(payload)) return payload.length;
  return 0;
};

const formatDate = (value) => (value ? new Date(value).toLocaleDateString("vi-VN") : "N/A");
const FEEDBACK_COUNT_PARAMS = { page: 1, pageSize: 1 };

/**
 * Dashboard mentor: các nhóm đang hướng dẫn kèm tiến độ, hoạt động gần nhất (mục mới nhất của nhật ký hoạt động)
 * và tổng số phản hồi đã gửi. Mỗi nhóm một query cho tiến độ / hoạt động / phản hồi, dùng chung bộ đệm với trang nhóm.
 * mentoringGroups: [{ id, name, topic, members, progress, lastUpdate, recentActivity }].
 */
export const useMentorDashboard = () => {
  const navigate = useNavigate();
  const mineQuery = useQuery(groupQueries.mine());
  // Nhóm đã đóng không còn "đang hướng dẫn"; vẫn xem lại được ở trang Nhóm hướng dẫn.
  const groups = useMemo(
    () => (mineQuery.data ?? []).filter((g) => String(g.status || "").toLowerCase() !== "closed"),
    [mineQuery.data],
  );

  const progress = useQueries({
    queries: groups.map((g) => ({ ...groupQueries.project(g.id), select: (r) => r?.project?.completionPercent ?? 0 })),
  });
  const activity = useQueries({ queries: groups.map((g) => groupQueries.latestActivity(g.id)) });
  const feedback = useQueries({ queries: groups.map((g) => feedbackQueries.list(g.id, FEEDBACK_COUNT_PARAMS)) });

  const mentoringGroups = groups.map((g, i) => {
    const latest = activity[i]?.data;
    return {
      id: g.id,
      name: g.name || "Nhóm không tên",
      topic: g.topic?.title || "Chưa có đề tài",
      members: g.currentMembers || 0,
      progress: progress[i]?.data ?? 0,
      lastUpdate: formatDate(latest?.createdAt || g.updatedAt),
      recentActivity: latest ? describeActivity(latest) : "Chưa có hoạt động",
    };
  });

  const totalGroups = mentoringGroups.length;
  return {
    loading: mineQuery.isLoading || progress.some((q) => q.isLoading),
    mentoringGroups,
    stats: {
      totalGroups,
      avgProgress: totalGroups > 0 ? Math.round(mentoringGroups.reduce((sum, g) => sum + g.progress, 0) / totalGroups) : 0,
      feedbackCount: feedback.reduce((sum, q) => sum + extractFeedbackCount(q.data), 0),
    },
    openGroup: (groupId) => navigate(`/mentor/my-groups/${groupId}`),
    goToMyGroups: () => navigate("/mentor/my-groups"),
  };
};
