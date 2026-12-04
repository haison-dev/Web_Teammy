import { boardApi } from "@/features/workspace/api/boardApi";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { queryClient } from "@/shared/api/queryClient";
import { notifyError } from "@/shared/utils/notifyError";
import { enrichCommentsWithMembers, normalizeCommentsList } from "./kanbanDataUtils";

export function createKanbanCommentActions({
  groupId, columns, groupMembers, canRead, isGroupClosed, patchTaskState, getTaskSnapshot,
}) {
  /** Bình luận của một task (lưu đệm theo task). fresh: luôn lấy bản mới (sau khi sửa hoặc có realtime). */
  const loadTaskComments = async (taskId, { fresh = false } = {}) => {
    if (!groupId || !taskId || !canRead) return [];
    try {
      const list = await queryClient.fetchQuery({
        ...workspaceQueries.taskComments(groupId, taskId),
        ...(fresh ? { staleTime: 0 } : {}),
      });
      const comments = enrichCommentsWithMembers(normalizeCommentsList(list), groupMembers);
      patchTaskState(taskId, () => ({ comments, commentCount: comments.length }));
      return comments;
    } catch {

      return [];
    }
  };

  const loadAllTasksComments = async () => {
    if (!groupId || isGroupClosed()) return;

    const taskIds = [];

    Object.values(columns).forEach((tasks) => {
      if (Array.isArray(tasks)) {
        tasks.forEach((task) => {
          if (task?.id && !task?.id?.startsWith('temp-')) {
            taskIds.push(task.id);
          }
        });
      }
    });

    if (taskIds.length > 0) {
      try {
        await Promise.all(
          taskIds.map((taskId) =>
            loadTaskComments(taskId).catch(() => [])
          )
        );
      } catch {
        // Tải bình luận hàng loạt chỉ để hiện số lượng nên lỗi được bỏ qua.
      }
    }
  };

  const addTaskComment = async (taskId, content) => {
    if (!groupId || !taskId || isGroupClosed()) return;
    const trimmed = (content || "").trim();
    if (!trimmed) return;
    const tempComment = {
      id: `temp-comment-${Date.now()}`,
      content: trimmed,
      createdAt: new Date().toISOString(),
      createdBy: "You",
    };
    patchTaskState(taskId, (task) => ({
      comments: [...(task.comments || []), tempComment],
      commentCount: (task.commentCount ?? 0) + 1,
    }));
    try {
      await boardApi.createTaskComment(groupId, taskId, {
        content: trimmed,
      });
      await loadTaskComments(taskId, { fresh: true });
    } catch (error) {
      notifyError(error);

      patchTaskState(taskId, (task) => ({
        comments: (task.comments || []).filter(
          (comment) => comment.id !== tempComment.id
        ),
        commentCount: Math.max(0, (task.commentCount ?? 1) - 1),
      }));
    }
  };

  const updateTaskComment = async (taskId, commentId, content) => {
    if (!groupId || !taskId || !commentId || isGroupClosed()) return;
    const trimmed = (content || "").trim();
    if (!trimmed) return;
    patchTaskState(taskId, (task) => ({
      comments: (task.comments || []).map((comment) =>
        comment.id === commentId ? { ...comment, content: trimmed } : comment
      ),
    }));
    try {
      await boardApi.updateTaskComment(groupId, commentId, {
        content: trimmed,
      });
    } catch (error) {
      notifyError(error);

      await loadTaskComments(taskId, { fresh: true });
    }
  };

  const deleteTaskComment = async (taskId, commentId) => {
    if (!groupId || !taskId || !commentId || isGroupClosed()) return;
    const snapshot = getTaskSnapshot(taskId);
    patchTaskState(taskId, (task) => ({
      comments: (task.comments || []).filter(
        (comment) => comment.id !== commentId
      ),
      commentCount: Math.max(0, (task.commentCount ?? 1) - 1),
    }));
    try {
      await boardApi.removeTaskComment(groupId, commentId);
      queryClient.invalidateQueries({ queryKey: workspaceKeys.taskComments(groupId, taskId), refetchType: "none" });
    } catch (error) {
      notifyError(error);

      patchTaskState(taskId, () => ({
        comments: snapshot?.comments || [],
        commentCount: snapshot?.commentCount ?? (snapshot?.comments || []).length,
      }));
    }
  };

  return { loadTaskComments, loadAllTasksComments, addTaskComment, updateTaskComment, deleteTaskComment };
}
