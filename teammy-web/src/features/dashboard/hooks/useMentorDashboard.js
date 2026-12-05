import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { requestQueries } from "@/features/requests/api/requestQueries";
import { describeActivity } from "@/features/groups/utils/activityText";

const formatDate = (value) => (value ? new Date(value).toLocaleDateString("vi-VN") : "N/A");

/**
 * Dashboard mentor: các nhóm đang hướng dẫn kèm tiến độ, hoạt động gần nhất (mục mới nhất của nhật ký hoạt động)
 * và số bài nộp đang chờ duyệt. Mỗi nhóm một query cho tiến độ / hoạt động / yêu cầu, dùng chung bộ đệm với trang nhóm.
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
  const requests = useQueries({ queries: groups.map((g) => requestQueries.list(g.id)) });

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
      pendingReviewCount: requests.reduce((sum, q) => sum + (q.data ?? []).filter((r) => r.status === "submitted").length, 0),
    },
    openGroup: (groupId) => navigate(`/mentor/my-groups/${groupId}`),
    goToMyGroups: () => navigate("/mentor/my-groups"),
  };
};
