import { boardApi } from "@/features/workspace/api/boardApi";
import { mapAssigneesWithMembers, normalizeKey, normalizePersonList } from "./kanbanDataUtils";
import { findColumnOfTask } from "./kanbanUtils";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const normalizeDueDate = (value) => {
  if (!value) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    // If already ISO format, return as is
    if (trimmed.includes('T') || trimmed.includes('Z')) {
      return trimmed;
    }
    // Convert YYYY-MM-DD to ISO string
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) {
      return `${match[1]}T00:00:00.000Z`;
    }
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
};

export function createKanbanTaskActions({
  groupId, columns, columnMeta, groupMembers, setColumns, setSelectedTask,
  isGroupClosed, fetchBoard, fetchGroupMembers, normalizeStatus, getColumnIdByStatus,
  patchTaskState, getTaskSnapshot, refreshTaskList,
}) {
  const createTask = async (payload) => {
    if (!groupId || isGroupClosed()) return;
    const tempId = `temp-${Date.now()}`;

    // Ensure groupMembers are loaded before processing assignees
    let membersToUse = groupMembers;
    if (groupMembers.length === 0) {
      membersToUse = await fetchGroupMembers();
    }

    // If payload.assignees is an array of IDs, map them to member objects
    let assigneeObjects = [];
    if (Array.isArray(payload.assignees) && payload.assignees.length > 0) {
      if (typeof payload.assignees[0] === 'string' || typeof payload.assignees[0] === 'number') {
        // It's an array of IDs, find the corresponding members
        assigneeObjects = payload.assignees
          .map(id => {
            const member = membersToUse.find(m =>
              normalizeKey(m.id) === normalizeKey(id) ||
              normalizeKey(m.userId) === normalizeKey(id) ||
              normalizeKey(m.email) === normalizeKey(id)
            );
            return member || { id: String(id), name: String(id), email: "", avatarUrl: "" };
          })
          .filter(Boolean);
      } else {
        // It's already an array of objects
        assigneeObjects = normalizePersonList(payload.assignees);
      }
    }

    const normalizedAssignees = mapAssigneesWithMembers(
      assigneeObjects,
      membersToUse
    );
    const normalizedDueDate = normalizeDueDate(payload.dueDate);
    const assigneeIds = normalizedAssignees.map((a) => a.id).filter(Boolean);
    const taskTitle = payload.title || "Công việc mới";
    const optimisticTask = {
      id: tempId,
      columnId: payload.columnId,
      title: taskTitle,
      description: payload.description || "",
      priority: (payload.priority || "medium").toLowerCase(),
      status: payload.status || "todo",
      dueDate: normalizedDueDate,
      assignees: normalizedAssignees,
      comments: [],
    };
    setColumns((prev) => ({
      ...prev,
      [payload.columnId]: [...(prev[payload.columnId] || []), optimisticTask],
    }));
    try {
      const created = await boardApi.createTask(groupId, {
        ...payload,
        dueDate: normalizedDueDate,
        assigneeIds,
      });
      const createdTaskId =
        created?.data?.taskId ||
        created?.data?.id ||
        created?.taskId ||
        created?.id ||
        null;
      if (createdTaskId && assigneeIds.length > 0) {
        await boardApi.replaceTaskAssignees(groupId, createdTaskId, {
          userIds: assigneeIds,
        });
      }
      // Ensure groupMembers are loaded before fetching board to properly map assignees
      let finalMembers = membersToUse;
      if (groupMembers.length === 0) {
        finalMembers = await fetchGroupMembers();
      } else {
        finalMembers = groupMembers;
      }

      // Store assignee IDs to restore after fetchBoard if needed
      const savedAssigneeIds = assigneeIds;
      await fetchBoard({ showLoading: false });

      // After fetchBoard, find the newly created task and ensure assignees are set
      // The task will have a real ID now, find it by matching title and columnId
      if (savedAssigneeIds.length > 0) {
        // Use finalMembers which we know is the latest fetched members
        setColumns((prev) => {
          const targetColumn = prev[payload.columnId];
          if (!targetColumn || !Array.isArray(targetColumn)) return prev;

          // Find the task that was just created (likely the one with matching title in this column)
          // and check if it has missing assignees
          const newlyCreatedTask = targetColumn.find(
            t => t.title === taskTitle &&
                 t.columnId === payload.columnId &&
                 (!t.assignees || t.assignees.length === 0)
          );

          if (newlyCreatedTask) {
            // Map the saved assignee IDs to member objects
            const restoredAssignees = mapAssigneesWithMembers(
              savedAssigneeIds.map(id => ({ id: String(id) })),
              finalMembers
            );

            return {
              ...prev,
              [payload.columnId]: targetColumn.map(t =>
                t.id === newlyCreatedTask.id ? { ...t, assignees: restoredAssignees } : t
              ),
            };
          }
          return prev;
        });

        // Also update selectedTask if it's the newly created one
        setSelectedTask((prev) => {
          if (!prev || prev.title !== taskTitle || prev.columnId !== payload.columnId) return prev;
          if (prev.assignees && prev.assignees.length > 0) return prev;

          const restoredAssignees = mapAssigneesWithMembers(
            savedAssigneeIds.map(id => ({ id: String(id) })),
            finalMembers
          );
          return { ...prev, assignees: restoredAssignees };
        });
      }
    } catch (error) {
      notifyError(error);
      // On error, remove optimistic task
      setColumns((prev) => {
        const colId = payload.columnId;
        if (!prev[colId]) return prev;
        return {
          ...prev,
          [colId]: prev[colId].filter((t) => t.id !== tempId),
        };
      });
    }
  };

  const updateTaskFields = async (taskId, changes, options = {}) => {
    if (!groupId || !taskId || isGroupClosed()) return;
    const { skipMove = false } = options;
    const normalizedChanges = { ...changes };
    if ("dueDate" in normalizedChanges) {
      normalizedChanges.dueDate = normalizeDueDate(normalizedChanges.dueDate);
    }
    const snapshot = getTaskSnapshot(taskId) || {};

    const resolveStatusAndColumn = (statusValue, columnIdValue) => {
      let resolvedStatus = statusValue;
      let resolvedColumnId = columnIdValue;
      if (statusValue && columnMeta?.[statusValue]) {
        resolvedColumnId = statusValue;
        resolvedStatus = normalizeStatus(
          columnMeta[statusValue]?.title || statusValue
        );
      } else if (statusValue && !columnIdValue) {
        const inferredColumnId = getColumnIdByStatus(statusValue);
        if (inferredColumnId) {
          resolvedColumnId = inferredColumnId;
        }
      }
      if (!resolvedStatus && resolvedColumnId && columnMeta?.[resolvedColumnId]) {
        resolvedStatus = normalizeStatus(
          columnMeta[resolvedColumnId]?.title || resolvedColumnId
        );
      }
      return { resolvedStatus, resolvedColumnId };
    };

    if (normalizedChanges.status || normalizedChanges.columnId) {
      const { resolvedStatus, resolvedColumnId } = resolveStatusAndColumn(
        normalizedChanges.status,
        normalizedChanges.columnId
      );
      if (resolvedStatus) normalizedChanges.status = resolvedStatus;
      if (resolvedColumnId) normalizedChanges.columnId = resolvedColumnId;
    }

    patchTaskState(taskId, () => normalizedChanges);
    try {
      const { resolvedStatus, resolvedColumnId } = resolveStatusAndColumn(
        normalizedChanges.status || snapshot.status,
        normalizedChanges.columnId || snapshot.columnId
      );
      const statusToSend = resolvedStatus || "todo";
      const payloadChanges = { ...normalizedChanges, status: statusToSend };
      delete payloadChanges.columnId;
      await boardApi.updateTask(groupId, taskId, {
        title: snapshot.title || "Công việc chưa đặt tên",
        description: snapshot.description || "",
        priority: snapshot.priority || "medium",
        status: statusToSend,
        dueDate: snapshot.dueDate || null,
        ...payloadChanges,
      });
      // Only trigger moveTaskToColumn if status changed and skipMove is false
      if (
        !skipMove &&
        normalizedChanges.status &&
        normalizedChanges.status !== snapshot.status
      ) {
        const targetColumnId =
          normalizedChanges.columnId || resolvedColumnId || normalizedChanges.status;
        if (targetColumnId && columns[targetColumnId] !== undefined) {
          await moveTaskToColumn(taskId, targetColumnId);
        }
      }
      await refreshTaskList();
    } catch (error) {
      notifyError(error);

      fetchBoard({ showLoading: false });
    }
  };

  const updateTaskAssignees = async (taskId, userIds) => {
    if (!groupId || !taskId || isGroupClosed()) return;
    const normalizedAssignees = (userIds || [])
      .map((id) => {
        if (!id) return null;
        const member = groupMembers.find((m) => m.id === id);
        if (member) return member;
        return {
          id,
          name: id,
          email: "",
          avatarUrl: "",
        };
      })
      .filter(Boolean);
    patchTaskState(taskId, () => ({ assignees: normalizedAssignees }));
    try {
      await boardApi.replaceTaskAssignees(groupId, taskId, {
        userIds,
      });
      await refreshTaskList();
    } catch (error) {
      notifyError(error);

      fetchBoard({ showLoading: false });
    }
  };

  const moveTaskToColumn = async (taskId, targetColumnId) => {
    if (!groupId || !taskId || !targetColumnId) return;
    let newState = columns;
    setColumns((prev) => {
      const ids = Object.keys(prev || {});
      const fromCol = findColumnOfTask(prev, taskId, ids);
      if (!fromCol || fromCol === targetColumnId) return prev;
      const task = prev[fromCol]?.find((t) => t.id === taskId);
      if (!task) return prev;
      const updatedFrom = prev[fromCol].filter((t) => t.id !== taskId);
      const updatedTo = [...(prev[targetColumnId] || []), { ...task, columnId: targetColumnId }];
      newState = {
        ...prev,
        [fromCol]: updatedFrom,
        [targetColumnId]: updatedTo,
      };
      return newState;
    });

    // Update selectedTask if it's the moved task
    setSelectedTask((prev) => {
      if (!prev || prev.id !== taskId) return prev;
      return { ...prev, columnId: targetColumnId };
    });

    const targetList = newState?.[targetColumnId] || [];
    const prevTaskId =
      targetList.length > 1 ? targetList[targetList.length - 2].id : null;

    try {
      // API moveTask already handles status update based on column, no need to call updateTaskFields
      await boardApi.moveTask(groupId, taskId, {
        columnId: targetColumnId,
        prevTaskId,
        nextTaskId: null,
      });
    } catch (error) {
      notifyError(error);

      fetchBoard({ showLoading: false });
    }
  };

  const deleteTask = async (taskId) => {
    if (!groupId || !taskId || isGroupClosed()) return;
    setColumns((prev) => {
      const ids = Object.keys(prev || {});
      const colId = findColumnOfTask(prev, taskId, ids);
      if (!colId) return prev;
      return {
        ...prev,
        [colId]: prev[colId].filter((t) => t.id !== taskId),
      };
    });
    try {
      await boardApi.removeTask(groupId, taskId);
      notify.success("Xóa nhiệm vụ thành công", undefined, { duration: 2000 });
    } catch (error) {
      notifyError(error);

      fetchBoard({ showLoading: false });
    }
  };

  return { createTask, updateTaskFields, updateTaskAssignees, deleteTask };
}
