import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { normalizeListTask, normalizeTitle, toApiStatusFilter } from "@/features/workspace/utils/taskListUtils";

export function useTaskListView({ groupId, enabled, board }) {
  const { columns, columnMeta, groupMembers, search, setSelectedTask } = board;
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const [pageSize, setPageSize] = useState(10);
  const searchText = search.trim();
  const filterKey = JSON.stringify([groupId, searchText, filterStatus, filterPriority, pageSize]);
  const [pagination, setPagination] = useState({ filterKey, page: 1 });
  const page = pagination.filterKey === filterKey ? pagination.page : 1;

  useEffect(() => {
    setPagination({ filterKey, page: 1 });
  }, [filterKey]);

  const listQuery = useQuery({
    ...workspaceQueries.boardList(groupId, {
      page,
      pageSize,
      search: searchText || undefined,
      status: toApiStatusFilter(filterStatus),
      priority: filterPriority === "All" ? undefined : filterPriority,
    }),
    enabled: Boolean(enabled && groupId),
  });
  const total = listQuery.data?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (!listQuery.isFetching && listQuery.isSuccess && page > lastPage) {
      setPagination({ filterKey, page: lastPage });
    }
  }, [filterKey, lastPage, listQuery.isFetching, listQuery.isSuccess, page]);

  const tasks = useMemo(
    () => (listQuery.data?.items ?? []).map((task) => normalizeListTask(task, groupMembers)),
    [listQuery.data, groupMembers],
  );
  const statusOptions = useMemo(() => {
    const labels = Object.values(columnMeta).map(({ title }) => normalizeTitle(title));
    return [...new Set(labels.map((label) => label === "to_do" ? "todo" : label))];
  }, [columnMeta]);

  const { taskById, priorityOptions } = useMemo(() => {
    const tasksById = new Map();
    const priorities = new Set();
    for (const task of Object.values(columns).flat()) {
      tasksById.set(task.id, task);
      if (task.priority) priorities.add(task.priority.toLowerCase());
    }
    return { taskById: tasksById, priorityOptions: [...priorities] };
  }, [columns]);

  return {
    tasks,
    total,
    loading: listQuery.isFetching,
    error: listQuery.error ? "Không tải được danh sách công việc." : "",
    page,
    setPage: (value) => setPagination({ filterKey, page: value }),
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
}
