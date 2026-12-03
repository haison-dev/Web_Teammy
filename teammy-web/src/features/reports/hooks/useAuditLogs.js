import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
import { reportQueries } from "@/features/reports/api/reportQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

export const ALL_ACTION = "All Action";
export const LOG_ACTIONS = [
  "GROUP_CREATED",
  "GROUP_MEMBER_JOINED",
  "GROUP_MEMBER_INVITED",
  "GROUP_MEMBER_LEFT",
  "GROUP_MEMBER_REMOVED",
  "GROUP_LEADER_CHANGED",
];

/** "YYYY-MM-DD HH:mm:ss" theo giờ máy. */
export const formatLogTime = (iso) => (iso ? dayjs(iso).format("YYYY-MM-DD HH:mm:ss") : "");

const toLogRow = (item, index) => ({
  key: item.activityId || index,
  timestamp: item.createdAt,
  actor: item.actorEmail || item.actorDisplayName || item.actorId || "Unknown",
  action: item.action,
  entity: item.entityType || "-",
  entityId: item.entityId || "-",
  status: item.status || "",
  platform: item.platform || "Unknown",
  level: item.severity || "",
  description: item.message || "",
});

const LOG_PARAMS = { limit: 200 };

/**
 * Nhật ký hoạt động (admin): 200 bản ghi gần nhất, lọc theo hành động, khoảng ngày và tìm theo người thực hiện/hành động/đối tượng.
 * filters.dateRange: ["YYYY-MM-DD", "YYYY-MM-DD"] hoặc null.
 */
export const useAuditLogs = () => {
  const [filters, setFilters] = useState({ search: "", action: ALL_ACTION, dateRange: null });
  const logsQuery = useQuery(reportQueries.activityLogs(LOG_PARAMS));
  useQueryError(logsQuery.error, (error) => notify.error("Không tải được nhật ký", getErrorMessage(error) || "Vui lòng thử lại."));
  const logs = useMemo(() => (logsQuery.data ?? []).map(toLogRow), [logsQuery.data]);
  const loading = logsQuery.isLoading;

  const searchText = filters.search.toLowerCase();
  const [rangeStart, rangeEnd] = filters.dateRange ?? [];
  const filteredLogs = logs.filter((log) => {
    const searchMatch =
      log.actor.toLowerCase().includes(searchText) ||
      (log.action || "").toLowerCase().includes(searchText) ||
      (log.entity || "").toLowerCase().includes(searchText);
    const actionMatch = filters.action === ALL_ACTION || log.action === filters.action;
    const dateMatch =
      !filters.dateRange ||
      (rangeStart &&
        rangeEnd &&
        !dayjs(log.timestamp).isBefore(dayjs(rangeStart).startOf("day")) &&
        !dayjs(log.timestamp).isAfter(dayjs(rangeEnd).endOf("day")));
    return searchMatch && actionMatch && dateMatch;
  });

  return {
    loading,
    logs: filteredLogs,
    filters,
    setFilter: (name, value) => setFilters((prev) => ({ ...prev, [name]: value })),
  };
};
