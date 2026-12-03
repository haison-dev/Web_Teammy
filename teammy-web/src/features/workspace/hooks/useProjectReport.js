import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { groupQueries } from "@/features/groups/api/groupQueries";

/**
 * Báo cáo tiến độ dự án của nhóm (TanStack Query, lưu đệm theo nhóm; nhóm đã đóng thì không tải).
 * metrics: completion %, completed, dueSoon, overdue, remaining. overdueItems: mục backlog chưa xong có hạn tới hôm nay.
 */
export const useProjectReport = ({ groupId, groupStatus, includeClosed = false }) => {
  const isGroupClosed = String(groupStatus || "").toLowerCase().includes("closed");
  // Dùng chung bộ đệm với % tiến độ ở trang nhóm (cùng khóa ["group", id, "project"]).
  const canRead = includeClosed || !isGroupClosed;
  const query = useQuery({ ...groupQueries.project(groupId), enabled: Boolean(groupId) && canRead });
  const data = canRead ? query.data : null;
  const loading = query.isLoading;
  const error = query.error ? "Không thể tải báo cáo" : null;

  const project = data?.project || {};
  const backlog = data?.tasks?.backlog || {};
  const milestones = useMemo(() => data?.tasks?.milestones || [], [data]);

  const allBacklogItems = useMemo(
    () => milestones.flatMap((m) => (m.items || []).map((item) => ({ ...item, milestoneName: m.name, milestoneId: m.milestoneId }))),
    [milestones],
  );

  const overdueItems = useMemo(() => {
    const now = dayjs();
    return allBacklogItems.filter(
      (item) => (item.status || "").toLowerCase() !== "completed" && item.dueDate && !dayjs(item.dueDate).isAfter(now, "day"),
    );
  }, [allBacklogItems]);

  return {
    loading,
    error,
    data,
    project,
    backlog,
    columns: data?.tasks?.columns || [],
    milestones,
    allBacklogItems,
    overdueItems,
    metrics: {
      completionPercent: project.completionPercent ?? 0,
      completedItems: project.completedItems ?? 0,
      dueSoonItems: project.dueSoonItems ?? 0,
      overdueItems: project.overdueItems ?? 0,
      remaining: backlog.remaining ?? 0,
    },
  };
};
