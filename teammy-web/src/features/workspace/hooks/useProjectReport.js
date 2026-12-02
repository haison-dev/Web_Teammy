import { useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";

/**
 * Báo cáo tiến độ dự án của nhóm (tải một lần mỗi nhóm; nhóm đã đóng thì không tải).
 * metrics: completion %, completed, dueSoon, overdue, remaining. overdueItems: mục backlog chưa xong có hạn tới hôm nay.
 */
export const useProjectReport = ({ groupId, groupStatus }) => {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const fetchedRef = useRef(null);
  const isGroupClosed = String(groupStatus || "").toLowerCase().includes("closed");

  useEffect(() => {
    if (isGroupClosed) {
      setData(null);
      setError(null);
      return;
    }
    if (!groupId || fetchedRef.current === groupId) return;
    fetchedRef.current = groupId;
    setLoading(true);
    setError(null);
    projectReportApi
      .getProject(groupId)
      .then((res) => setData(res.data))
      .catch(() => setError(t("failedLoadReport") || "Failed to load report"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isGroupClosed]);

  const project = data?.project || {};
  const backlog = data?.tasks?.backlog || {};
  const milestones = data?.tasks?.milestones || [];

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
