import { useEffect, useMemo, useState, useRef } from "react";
import { useWorkspaceRealtime } from "@/features/workspace/hooks/useWorkspaceRealtime";
import {
  filterColumns,
  findColumnOfTask,
} from "@/features/workspace/utils/kanbanUtils";
import { notify } from "@/shared/feedback/feedbackStore";
import { isGroupClosedStatus } from "@/features/groups/utils/groupStatusUtils";
import { workspaceKeys } from "@/features/workspace/api/workspaceQueries";
import { queryClient } from "@/shared/api/queryClient";
import { boardApi } from "@/features/workspace/api/boardApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { useKanbanBoardData } from "./useKanbanBoardData";
import { createKanbanTaskActions } from "@/features/workspace/utils/kanbanTaskActions";
import { createKanbanCommentActions } from "@/features/workspace/utils/kanbanCommentActions";
import { useKanbanDrag } from "./useKanbanDrag";

export function useKanbanBoard(groupId, { includeClosed = false, groupStatus } = {}) {
  const isGroupClosed = () => isGroupClosedStatus(groupStatus);
  const canRead = includeClosed || !isGroupClosed();
  const {
    columns, setColumns, columnMeta, setColumnMeta, groupMembers, selectedTask, setSelectedTask,
    loading, error, fetchBoard, fetchGroupMembers,
  } = useKanbanBoardData(groupId, canRead);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const selectedTaskRef = useRef(null);

  useEffect(() => {
    selectedTaskRef.current = selectedTask;
  }, [selectedTask]);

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
    refreshTaskList: () => queryClient.invalidateQueries({ queryKey: workspaceKeys.boardList(groupId) }),
  });
  const { handleDragOver, handleDragEnd, dragProcessingRef } = useKanbanDrag({
    groupId, columns, setColumns, getStatusByColumnId, getTaskSnapshot, isGroupClosed, fetchBoard,
  });
  const { loadTaskComments, addTaskComment, updateTaskComment, deleteTaskComment } =
    createKanbanCommentActions({ groupId, groupMembers, canRead, isGroupClosed, patchTaskState, getTaskSnapshot });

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
    enabled: !isGroupClosed(),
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
    addTaskComment,
    updateTaskComment,
    deleteTaskComment,
    updateColumnPositionOptimistic,
  };
}
