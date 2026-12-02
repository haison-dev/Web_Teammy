import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { boardApi } from "@/features/workspace/api/boardApi";
import { notifyError } from "@/shared/utils/notifyError";
import { normalizeTitle } from "@/features/workspace/utils/taskListUtils";

const isDoneStatus = (value) => ["done", "completed"].includes(String(value || "").trim().toLowerCase());

const getAssigneeId = (assignee) =>
  !assignee ? "" : typeof assignee === "string" ? assignee : assignee.id || assignee.userId || assignee.memberId || assignee.email || "";

/**
 * Thông tin hiển thị của một thẻ task: quá hạn (chưa xong và hạn trước hôm nay), số bình luận,
 * và chỉ số cột trong các cột chưa xong (để chọn màu trạng thái).
 */
export const getTaskCardInfo = (task, columnMeta = {}) => {
  const column = columnMeta[task.columnId];
  const notDone = Object.values(columnMeta)
    .sort((a, b) => (a.position || 0) - (b.position || 0))
    .filter((col) => !col.isDone);
  return {
    isDone: Boolean(column?.isDone),
    stageIndex: notDone.findIndex((col) => col.columnId === task.columnId),
    isOverdue:
      Boolean(task?.dueDate) &&
      dayjs(task.dueDate).isValid() &&
      dayjs(task.dueDate).isBefore(dayjs().startOf("day")) &&
      !column?.isDone &&
      !isDoneStatus(task.status),
    commentsCount: Array.isArray(task.comments) ? task.comments.length : 0,
  };
};

/**
 * Các cột của bảng kanban theo thứ tự: { id, meta, status, index, canMoveLeft, canMoveRight, tasks }.
 * moveColumn(id, "left" | "right") đổi chỗ với cột bên cạnh (cập nhật ngay, lỗi thì hoàn tác).
 * createQuickTask(columnId, { title, dueDate, assignees }) tạo task nhanh trong cột.
 *
 * @param board  Kết quả useKanbanBoard.
 * @param readOnly  true thì không cho thêm/xóa/di chuyển (mentor xem nhóm).
 */
export const useKanbanColumns = ({ groupId, board, readOnly = false }) => {
  const { columnMeta, filteredColumns, createTask, updateColumnPositionOptimistic, refetchBoard } = board;

  const columns = useMemo(() => {
    const sorted = Object.entries(columnMeta || {}).sort((a, b) => (a[1]?.position || 0) - (b[1]?.position || 0));
    return sorted.map(([id, meta], index) => {
      const status = normalizeTitle(meta?.title || id);
      return {
        id,
        meta,
        status: status === "to_do" ? "todo" : status,
        index,
        canMoveLeft: !readOnly && index > 0,
        canMoveRight: !readOnly && index < sorted.length - 1,
        tasks: filteredColumns?.[id] || [],
      };
    });
  }, [columnMeta, filteredColumns, readOnly]);

  const moveColumn = async (columnId, direction) => {
    if (readOnly) return;
    const index = columns.findIndex((col) => col.id === columnId);
    const neighbor = columns[direction === "left" ? index - 1 : index + 1];
    if (index < 0 || !neighbor) return;
    const current = columns[index];
    const currentPosition = current.meta?.position ?? 0;
    const neighborPosition = neighbor.meta?.position ?? 0;

    updateColumnPositionOptimistic?.(columnId, neighborPosition, neighbor.id, currentPosition);
    try {
      await Promise.all([
        boardApi.updateColumn(groupId, columnId, { position: neighborPosition, columnName: current.meta?.title || columnId }),
        boardApi.updateColumn(groupId, neighbor.id, { position: currentPosition, columnName: neighbor.meta?.title || neighbor.id }),
      ]);
      refetchBoard?.({ showLoading: false });
    } catch (error) {
      notifyError(error);
      updateColumnPositionOptimistic?.(columnId, currentPosition, neighbor.id, neighborPosition);
    }
  };

  const createQuickTask = (columnId, payload = {}) => {
    if (readOnly || !createTask) return;
    const column = columns.find((col) => col.id === columnId);
    createTask({
      columnId,
      title: payload.title || "New Task",
      description: payload.description || "",
      priority: payload.priority || "medium",
      status: column?.status,
      dueDate: payload.dueDate || null,
      assignees: (payload.assignees || []).map(getAssigneeId),
    });
  };

  return { columns, moveColumn, createQuickTask };
};

/** Form tạo nhanh task trong một cột: tiêu đề, hạn, người được gán. */
export const useQuickTaskForm = (onCreate) => {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [assignees, setAssignees] = useState([]);

  const reset = () => {
    setOpen(false);
    setTitle("");
    setDueDate("");
    setAssignees([]);
  };

  return {
    open,
    openForm: () => setOpen(true),
    title,
    setTitle,
    dueDate,
    setDueDate,
    assignees,
    toggleAssignee: (member) =>
      setAssignees((prev) =>
        prev.some((a) => getAssigneeId(a) === getAssigneeId(member)) ? prev.filter((a) => getAssigneeId(a) !== getAssigneeId(member)) : [...prev, member],
      ),
    submit: () => {
      if (!title.trim()) return;
      onCreate?.({ title: title.trim(), priority: "medium", dueDate: dueDate || null, assignees });
      reset();
    },
    cancel: reset,
  };
};
