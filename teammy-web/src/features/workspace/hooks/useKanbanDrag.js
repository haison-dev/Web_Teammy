import { useRef } from "react";
import { boardApi } from "@/features/workspace/api/boardApi";
import { findColumnOfTask, moveTaskAcrossColumns } from "@/features/workspace/utils/kanbanUtils";
import { notifyError } from "@/shared/utils/notifyError";

export function useKanbanDrag({ groupId, columns, setColumns, getStatusByColumnId, getTaskSnapshot, isGroupClosed, fetchBoard }) {
  const dragProcessingRef = useRef(false);
  const pendingMovesRef = useRef([]);

  const handleDragOver = ({ active, over }) => {
    if (!over) return;
    setColumns((prev) => {
      const ids = Object.keys(prev || {});
      return moveTaskAcrossColumns(prev, active.id, over.id, ids);
    });
  };

  const handleDragEnd = async ({ active, over }) => {
    if (!over) return;

    let newState = columns;
    const activeId = active.id;
    const overId = over.id;

    setColumns((prev) => {
      const ids = Object.keys(prev || {});
      const moved = moveTaskAcrossColumns(prev, activeId, overId, ids);
      const dynamicIds = Object.keys(moved || {});
      const toColCandidate =
        findColumnOfTask(moved, overId, dynamicIds) ||
        (dynamicIds.includes(overId)
          ? overId
          : findColumnOfTask(moved, activeId, dynamicIds));
      const targetStatus = getStatusByColumnId(toColCandidate);

      const nextState =
        toColCandidate && targetStatus
          ? {
              ...moved,
              [toColCandidate]: (moved[toColCandidate] || []).map((t) =>
                t.id === activeId
                  ? { ...t, status: targetStatus, columnId: toColCandidate }
                  : t
              ),
            }
          : moved;

      newState = nextState;
      return nextState;
    });

    const dynamicIds = Object.keys(newState || {});
    const toCol =
      findColumnOfTask(newState, overId, dynamicIds) ||
      (dynamicIds.includes(overId)
        ? overId
        : findColumnOfTask(newState, activeId, dynamicIds));

    if (!groupId || !toCol || !newState?.[toCol]) {
      return;
    }

    const ids = newState[toCol].map((t) => t.id);
    const index = ids.indexOf(activeId);
    const prevTaskId = index > 0 ? ids[index - 1] : null;
    const nextTaskId =
      index >= 0 && index < ids.length - 1 ? ids[index + 1] : null;

    const targetStatus = getStatusByColumnId(toCol);
    const movePayload = {
      taskId: activeId,
      columnId: toCol,
      prevTaskId,
      nextTaskId,
      targetStatus,
    };

    // Queue move requests: keep latest per task while one is in-flight
    if (dragProcessingRef.current) {
      const queue = pendingMovesRef.current || [];
      const nextQueue = queue.filter((item) => item.taskId !== movePayload.taskId);
      nextQueue.push(movePayload);
      pendingMovesRef.current = nextQueue;
      return;
    }
    pendingMovesRef.current = [];
    executeMove(movePayload);
  };

  const executeMove = async (payload) => {
    if (!groupId || !payload?.taskId || !payload?.columnId || isGroupClosed()) return;

    dragProcessingRef.current = true;
    try {
      // Build move payload - only include fields that have values
      const movePayload = {
        columnId: payload.columnId,
      };

      // Only include prevTaskId and nextTaskId if they have values (not null/undefined)
      if (payload.prevTaskId) {
        movePayload.prevTaskId = payload.prevTaskId;
      }
      if (payload.nextTaskId) {
        movePayload.nextTaskId = payload.nextTaskId;
      }

      // moveTask API handles position; updateTask keeps status in sync with column title.
      await boardApi.moveTask(groupId, payload.taskId, movePayload);
      if (payload.targetStatus) {
        const snapshot = getTaskSnapshot(payload.taskId) || {};
        await boardApi.updateTask(
          groupId,
          payload.taskId,
          {
            title: snapshot.title || "Công việc chưa đặt tên",
            description: snapshot.description || "",
            priority: snapshot.priority || "medium",
            status: payload.targetStatus,
            dueDate: snapshot.dueDate || null,
          });
      }
    } catch (err) {
      notifyError(err);
      fetchBoard();
    } finally {
      dragProcessingRef.current = false;
      const queue = pendingMovesRef.current || [];
      const next = queue.shift();
      pendingMovesRef.current = queue;
      if (next) {
        executeMove(next);
      }
    }
  };

  return { handleDragOver, handleDragEnd, dragProcessingRef };
}
