import { useCallback, useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { normalizeAssignees, normalizeListTask, normalizeTitle, toApiStatusFilter } from "@/features/workspace/utils/taskListUtils";

const statusKey = (value = "") => value.toString().toLowerCase().replace(/[\s_]+/g, "");

/**
 * Dạng danh sách của bảng công việc: tải task theo trang từ API (khi enabled), lọc theo từ khóa/trạng thái/độ ưu tiên.
 * Server không phân trang thì phân trang phía client. Bấm một task trả về bản đầy đủ từ board (openTask).
 *
 * @param board Kết quả useKanbanBoard: columns, columnMeta, groupMembers, search, setSelectedTask.
 */
export const useTaskListView = ({ groupId, enabled, board }) => {
  const { columns, columnMeta, groupMembers, search, setSelectedTask } = board;
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const queryClient = useQueryClient();

  // Trang hiện tại lấy từ máy chủ (lưu đệm theo trang/bộ lọc; đổi trang vẫn giữ trang cũ trong lúc tải).
  const params = useMemo(() => {
    const next = { page, pageSize };
    const apiStatus = toApiStatusFilter(filterStatus);
    if (apiStatus) next.status = apiStatus;
    return next;
  }, [page, pageSize, filterStatus]);
  const listOptions = workspaceQueries.boardList(groupId, params);
  const listQuery = useQuery({ ...listOptions, enabled: Boolean(enabled && groupId), placeholderData: keepPreviousData });
  const rawTasks = useMemo(() => (listQuery.error ? [] : (listQuery.data?.items ?? [])), [listQuery.data, listQuery.error]);
  const loading = listQuery.isFetching;
  const error = listQuery.error ? "Không tải được danh sách công việc." : "";

  const filterTasks = useCallback(
    (tasks) => {
      const searchValue = (search || "").toLowerCase().trim();
      return tasks.filter((task) => {
        const effectiveStatus = statusKey(columnMeta?.[task.columnId]?.title || task.status || task.columnId || "");
        return (
          (!searchValue || (task.title || "").toLowerCase().includes(searchValue) || (task.description || "").toLowerCase().includes(searchValue)) &&
          (filterStatus === "All" || effectiveStatus === statusKey(filterStatus)) &&
          (filterPriority === "All" || (task.priority || "").toLowerCase() === filterPriority.toLowerCase())
        );
      });
    },
    [search, filterStatus, filterPriority, columnMeta],
  );

  const tasks = useMemo(() => filterTasks(rawTasks.map((task) => normalizeListTask(task, groupMembers)).filter(Boolean)), [rawTasks, groupMembers, filterTasks]);

  // Dùng dữ liệu board để ước lượng tổng khi API không trả tổng.
  const fallbackCount = useMemo(
    () =>
      filterTasks(
        Object.entries(columns || {}).flatMap(([colId, list]) =>
          (list || []).map((task) => normalizeListTask({ ...task, columnId: colId }, groupMembers)).filter(Boolean),
        ),
      ).length,
    [columns, groupMembers, filterTasks],
  );

  useEffect(() => {
    setPage(1);
  }, [filterStatus, filterPriority, pageSize, groupId]);

  // API không trả tổng thì ước lượng theo dữ liệu board.
  const apiTotal = listQuery.data?.total ?? 0;
  const total = listQuery.error ? 0 : apiTotal > rawTasks.length ? apiTotal : Math.max(rawTasks.length, fallbackCount);
  const isServerPaged = total > rawTasks.length;

  const pagedTasks = isServerPaged
    ? tasks.slice(0, pageSize)
    : tasks.slice(Math.max(0, (page - 1) * pageSize), Math.max(0, (page - 1) * pageSize) + pageSize);

  const taskById = useMemo(() => {
    const map = new Map();
    Object.values(columns || {}).forEach((list) => (list || []).forEach((task) => task?.id && map.set(task.id, task)));
    return map;
  }, [columns]);

  /** Trạng thái lấy từ tên cột và trạng thái task ("to_do" gộp thành "todo"). */
  const statusOptions = useMemo(() => {
    const set = new Set();
    const add = (raw) => {
      if (!raw) return;
      const key = normalizeTitle(raw);
      if (key) set.add(key === "to_do" ? "todo" : key);
    };
    Object.entries(columnMeta || {}).forEach(([colId, meta]) => add(meta?.title || colId));
    Object.values(columns || {}).forEach((list) => (list || []).forEach((task) => add(task.status)));
    return [...set];
  }, [columns, columnMeta]);

  const priorityOptions = useMemo(() => {
    const set = new Set();
    Object.values(columns || {}).forEach((list) => (list || []).forEach((task) => task.priority && set.add(task.priority.toLowerCase())));
    return [...set];
  }, [columns]);

  /** Cập nhật ngay task trong danh sách khi sửa ở modal (không cần tải lại). status là id cột. */
  const patchTask = (taskId, changes = {}) => {
    if (!taskId) return;
    queryClient.setQueryData(listOptions.queryKey, (prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((task) => {
              if (String(task.id || task.taskId || task._id) !== String(taskId)) return task;
              const next = { ...task, ...changes };
              if (changes.status && columnMeta?.[changes.status]) next.columnId = changes.status;
              if (changes.columnId) next.columnId = changes.columnId;
              return next;
            }),
          }
        : prev,
    );
  };

  /** Hàm sửa task cho modal chi tiết: cập nhật danh sách rồi gọi board. */
  const boardWithListSync = {
    ...board,
    updateTaskFields: (taskId, changes, options) => {
      patchTask(taskId, changes);
      board.updateTaskFields(taskId, changes, options);
    },
    updateTaskAssignees: (taskId, userIds) => {
      patchTask(taskId, { assignees: normalizeAssignees(userIds, groupMembers) });
      board.updateTaskAssignees(taskId, userIds);
    },
  };

  return {
    boardWithListSync,
    patchTask,
    tasks: pagedTasks,
    total: isServerPaged ? total : tasks.length,
    loading,
    error,
    page,
    setPage,
    pageSize,
    setPageSize,
    filterStatus,
    setFilterStatus,
    filterPriority,
    setFilterPriority,
    statusOptions,
    priorityOptions,
    openTask: (task) => task && setSelectedTask(taskById.get(task.id) || task),
  };
};
