import { useEffect, useMemo, useState, useRef } from "react";
import { useWorkspaceRealtime } from "@/features/workspace/hooks/useWorkspaceRealtime";
import {
  filterColumns,
  findColumnOfTask,
} from "@/features/workspace/utils/kanbanUtils";
import { notify } from "@/shared/feedback/feedbackStore";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { queryClient } from "@/shared/api/queryClient";
import { boardApi } from "@/features/workspace/api/boardApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { buildStateFromApi, commentsMetaEqual, enrichCommentsWithMembers, normalizePersonList } from "@/features/workspace/utils/kanbanDataUtils";
import { createKanbanTaskActions } from "@/features/workspace/utils/kanbanTaskActions";
import { createKanbanCommentActions } from "@/features/workspace/utils/kanbanCommentActions";
import { useKanbanDrag } from "./useKanbanDrag";

export function useKanbanBoard(groupId, options = {}) {
  const { skipApiCalls = false, includeClosed = false, groupStatus } = options;
  const [columns, setColumns] = useState({});
  const [columnMeta, setColumnMeta] = useState({});
  const [groupMembers, setGroupMembers] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const commentsLoadedRef = useRef(false);
  const columnsRef = useRef({});
  const selectedTaskRef = useRef(null);
  useEffect(() => {
    columnsRef.current = columns;
    selectedTaskRef.current = selectedTask;
  });

  const isGroupClosed = () => {
    if (skipApiCalls) return true;
    if (!groupStatus) return false;
    const statusLower = (groupStatus || "").toLowerCase();
    return statusLower.includes("closed");
  };

  const canRead = !skipApiCalls && (includeClosed || !isGroupClosed());


  /**
   * Tải bảng qua bộ đệm TanStack Query: lần đầu có bảng đã lưu thì hiện ngay (không vòng chờ) rồi lấy bản mới;
   * nhiều lời gọi cùng lúc chỉ một request. Gọi sau khi sửa (showLoading: false) thì làm mới cả các dữ liệu phụ thuộc bảng.
   */
  const fetchBoard = async ({ showLoading = true } = {}) => {
    if (!groupId || !canRead) return;
    const boardKey = workspaceKeys.board(groupId);
    const cached = showLoading ? queryClient.getQueryData(boardKey) : undefined;
    try {
      if (cached) {
        const seeded = buildStateFromApi(cached, groupMembers);
        setColumns(seeded.colState);
        setColumnMeta(seeded.metaState);
      } else if (showLoading) setLoading(true);
      setError(null);
      const data = await queryClient.fetchQuery({ ...workspaceQueries.board(groupId), staleTime: 0 });
      const { colState, metaState } = buildStateFromApi(data || {}, groupMembers);
      if (!showLoading) {
        // Tiến độ dự án, dạng danh sách và đánh giá thành viên tính từ bảng.
        queryClient.invalidateQueries({ queryKey: groupKeys.project(groupId) });
        queryClient.invalidateQueries({ queryKey: workspaceKeys.boardList(groupId) });
        queryClient.invalidateQueries({ queryKey: workspaceKeys.performance(groupId) });
      }
      // Bảng không kèm bình luận: giữ bình luận đã tải để tải lại không làm mất chúng.
      const known = new Map();
      Object.values(columnsRef.current || {}).forEach((tasks) => (tasks || []).forEach((task) => known.set(task.id, task.comments)));
      Object.values(colState).forEach((tasks) =>
        tasks.forEach((task) => {
          if (known.has(task.id)) task.comments = known.get(task.id);
        }),
      );
      // Công việc đang mở: lấy bản mới, hoặc đóng nếu người khác vừa xóa.
      setSelectedTask((prev) => {
        if (!prev) return prev;
        const fresh = Object.values(colState).flat().find((task) => task.id === prev.id);
        return fresh ? { ...prev, ...fresh, comments: prev.comments } : null;
      });
      setColumns(colState);
      setColumnMeta(metaState);
    } catch {
      setError("Không tải được bảng công việc.");
      // Đã hiện bảng từ bộ đệm thì giữ nguyên.
      if (!cached) {
        setColumns({});
        setColumnMeta({});
      }
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const fetchGroupMembers = async () => {
    if (!groupId || !canRead) {
      setGroupMembers([]);
      return [];
    }
    try {
      // Dùng chung bộ đệm thành viên với useGroupDetail: cùng trang thì chỉ một request.
      const rawList = await queryClient.fetchQuery(groupQueries.members(groupId));
      const normalized = normalizePersonList(rawList);
      setGroupMembers(normalized);
      return normalized;
    } catch {

      setGroupMembers([]);
      return [];
    }
  };

  const reloadRef = useRef({ fetchBoard, fetchGroupMembers });
  useEffect(() => {
    reloadRef.current = { fetchBoard, fetchGroupMembers };
  });

  useEffect(() => {
    if (!groupId) {
      // Reset state when groupId is null
      setColumns({});
      setColumnMeta({});
      setGroupMembers([]);
      setSelectedTask(null);
      commentsLoadedRef.current = null;
      return;
    }

    if (!canRead) {
      commentsLoadedRef.current = null;
      setColumns({});
      setColumnMeta({});
      setGroupMembers([]);
      return;
    }

    // Only load if groupId changed
    if (commentsLoadedRef.current === groupId) return;

    commentsLoadedRef.current = groupId;
    void reloadRef.current.fetchBoard();
    void reloadRef.current.fetchGroupMembers();

  }, [groupId, canRead]);

  useEffect(() => {
    if (!groupMembers || groupMembers.length === 0) return;
    setColumns((prev) => {
      if (!prev || typeof prev !== "object") return prev;
      let changed = false;
      const next = {};
      Object.entries(prev).forEach(([colId, tasks]) => {
        const updatedTasks = (tasks || []).map((task) => {
          const updatedComments = enrichCommentsWithMembers(
            task.comments || [],
            groupMembers
          );
          if (commentsMetaEqual(task.comments || [], updatedComments)) {
            return task;
          }
          changed = true;
          return { ...task, comments: updatedComments };
        });
        next[colId] = updatedTasks;
      });
      return changed ? next : prev;
    });
    setSelectedTask((prev) => {
      if (!prev) return prev;
      const updatedComments = enrichCommentsWithMembers(
        prev.comments || [],
        groupMembers
      );
      if (commentsMetaEqual(prev.comments || [], updatedComments)) {
        return prev;
      }
      return {
        ...prev,
        comments: updatedComments,
      };
    });
  }, [groupMembers]);

  const filteredColumns = useMemo(() => {
    if (!columns || typeof columns !== "object") return {};
    const ids = Object.keys(columns || {});
    return filterColumns(columns, search, filterStatus, filterPriority, ids);
  }, [columns, search, filterStatus, filterPriority]);

  const normalizeStatus = (value = "") =>
    value.toLowerCase().replace(/\s+/g, "_");

  const getStatusByColumnId = (columnId) => {
    if (!columnId) return "";
    return normalizeStatus(columnMeta?.[columnId]?.title || columnId);
  };

  const getColumnIdByStatus = (status) => {
    const target = normalizeStatus(status);
    const entry = Object.entries(columnMeta || {}).find(([id, meta]) => {
      const title = normalizeStatus(meta?.title || id);
      return title === target;
    });
    return entry?.[0] || null;
  };

  const createColumn = async (payload) => {
    if (!groupId || isGroupClosed()) return;
    try {
      await boardApi.createColumn(groupId, payload);
      fetchBoard({ showLoading: false });
    } catch (error) {
      notify.error("Hành động thất bại", getErrorMessage(error, "Vui lòng thử lại."));
    }
  };

  const deleteColumn = async (columnId) => {
    if (!groupId || !columnId || isGroupClosed()) return;
    try {
      await boardApi.removeColumn(groupId, columnId);
      notify.success("Xóa cột thành công", undefined, { duration: 2000 });
      fetchBoard({ showLoading: false });
    } catch (error) {
      notify.error("Hành động thất bại", getErrorMessage(error, "Vui lòng thử lại."));
    }
  };

  const patchTaskState = (taskId, updater) => {
    setColumns((prev) => {
      const ids = Object.keys(prev || {});
      const colId = findColumnOfTask(prev, taskId, ids);
      if (!colId) return prev;
      return {
        ...prev,
        [colId]: prev[colId].map((t) =>
          t.id === taskId ? { ...t, ...updater(t) } : t
        ),
      };
    });
    setSelectedTask((prev) => {
      if (!prev || prev.id !== taskId) return prev;
      return { ...prev, ...updater(prev) };
    });
  };

  const getTaskSnapshot = (taskId) => {
    const ids = Object.keys(columns || {});
    const colId = findColumnOfTask(columns, taskId, ids);
    if (!colId) return null;
    return columns[colId]?.find((t) => t.id === taskId) || null;
  };

  const { createTask, updateTaskFields, updateTaskAssignees, deleteTask } = createKanbanTaskActions({
    groupId, columns, columnMeta, groupMembers, setColumns, setSelectedTask,
    isGroupClosed, fetchBoard, fetchGroupMembers, normalizeStatus, getColumnIdByStatus,
    patchTaskState, getTaskSnapshot,
  });
  const { handleDragOver, handleDragEnd, dragProcessingRef } = useKanbanDrag({
    groupId, columns, setColumns, getStatusByColumnId, getTaskSnapshot, isGroupClosed, fetchBoard,
  });
  const { loadTaskComments, loadAllTasksComments, addTaskComment, updateTaskComment, deleteTaskComment } =
    createKanbanCommentActions({ groupId, columns, groupMembers, canRead, isGroupClosed, patchTaskState, getTaskSnapshot });

  // Người khác sửa bảng: tải lại bảng (hoãn nếu mình đang kéo thả) và bình luận của công việc bị đổi.
  const handleRealtimeChange = async (changes) => {
    if (dragProcessingRef.current) {
      setTimeout(() => handleRealtimeChange(changes), 800);
      return;
    }
    const boardChanged = changes.some((c) => c.entity !== "comment" || c.action === "COMMENT_DELETED");
    if (boardChanged) await fetchBoard({ showLoading: false });
    const taskIds = new Set();
    changes.forEach((c) => {
      if (c.entity === "*") return;
      if (c.entity === "comment" && c.action === "COMMENT_ADDED" && c.entityId) taskIds.add(c.entityId);
      // Khi sửa hoặc xóa, sự kiện mang ID bình luận. Tải lại bình luận của công việc đang mở.
      if (c.entity === "comment" && ["COMMENT_UPDATED", "COMMENT_DELETED"].includes(c.action) && selectedTaskRef.current?.id) {
        taskIds.add(selectedTaskRef.current.id);
      }
    });
    if (changes.some((c) => c.entity === "*") && selectedTaskRef.current?.id) taskIds.add(selectedTaskRef.current.id);
    await Promise.all([...taskIds].map((taskId) => loadTaskComments(taskId, { fresh: true })));
  };

  useWorkspaceRealtime(groupId, ["task", "column", "comment"], handleRealtimeChange, {
    enabled: !skipApiCalls && !isGroupClosed(),
  });

  const updateColumnPositionOptimistic = (columnId, newPosition, swapColumnId, swapPosition) => {
    setColumnMeta((prev) => {
      if (!prev || typeof prev !== "object") return prev;
      const updated = { ...prev };
      if (updated[columnId]) {
        updated[columnId] = { ...updated[columnId], position: newPosition };
      }
      if (swapColumnId && updated[swapColumnId]) {
        updated[swapColumnId] = { ...updated[swapColumnId], position: swapPosition };
      }
      return updated;
    });
  };

  return {
    columns,
    columnMeta,
    filteredColumns,
    loading,
    error,
    selectedTask,
    setSelectedTask,
    search,
    setSearch,
    filterStatus,
    setFilterStatus,
    filterPriority,
    setFilterPriority,
    handleDragOver,
    handleDragEnd,
    createColumn,
    createTask,
    updateTaskFields,
    updateTaskAssignees,
    deleteTask,
    deleteColumn,
    refetchBoard: fetchBoard,
    groupMembers,
    loadTaskComments,
    loadAllTasksComments,
    addTaskComment,
    updateTaskComment,
    deleteTaskComment,
    updateColumnPositionOptimistic,
  };
}

