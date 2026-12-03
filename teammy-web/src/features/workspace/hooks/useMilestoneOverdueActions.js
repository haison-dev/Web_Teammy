import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/shared/feedback/feedbackStore";
import dayjs from "dayjs";
import { milestoneApi } from "@/features/workspace/api/milestoneApi";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { getErrorMessage } from "@/shared/api/apiError";

const getMilestoneId = (milestone) => milestone?.milestoneId || milestone?.id || null;

/**
 * Việc quá hạn của một milestone (tải khi đang xem, lưu đệm theo milestone) và gia hạn milestone.
 */
export default function useMilestoneOverdueActions({ groupId, milestone, isActive, onRefresh, onExtended }) {
  const queryClient = useQueryClient();
  const [extendDate, setExtendDate] = useState(null);
  const [extendLoading, setExtendLoading] = useState(false);

  const milestoneId = getMilestoneId(milestone);
  const enabled = Boolean(isActive && groupId && milestoneId);
  const query = useQuery({ ...workspaceQueries.overdueActions(groupId, milestoneId), enabled });

  const resetState = useCallback(() => setExtendDate(null), []);
  useEffect(() => {
    if (!enabled) resetState();
  }, [enabled, resetState]);

  const fetchOverdueActions = useCallback(
    () =>
      groupId && milestoneId
        ? queryClient.invalidateQueries({ queryKey: workspaceKeys.overdueActions(groupId, milestoneId) })
        : Promise.resolve(),
    [groupId, milestoneId, queryClient],
  );

  const handleExtendMilestone = useCallback(
    async (options = {}) => {
      if (!groupId || !milestoneId) return;
      if (!extendDate) {
        notify.info("Vui lòng chọn ngày.");
        return;
      }
      setExtendLoading(true);
      try {
        await milestoneApi.extend(groupId, milestoneId, { newTargetDate: dayjs(extendDate).format("YYYY-MM-DD"), ...options });
        notify.success("Backlog đã cập nhật");
        setExtendDate(null);
        onExtended?.(extendDate);
        fetchOverdueActions();
        onRefresh?.();
        return true;
      } catch (err) {
        notify.info("Hành động thất bại", getErrorMessage(err) || "Vui lòng thử lại.");
        return false;
      } finally {
        setExtendLoading(false);
      }
    },
    [groupId, milestoneId, extendDate, onExtended, onRefresh, fetchOverdueActions],
  );

  return {
    overdueActions: enabled ? (query.data ?? null) : null,
    overdueLoading: enabled && query.isFetching,
    overdueError: enabled && query.error ? getErrorMessage(query.error) || "Không tải được các việc quá hạn" : "",
    extendDate,
    extendLoading,
    fetchOverdueActions,
    handleExtendMilestone,
    resetState,
    setExtendDate,
  };
}
