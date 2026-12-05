import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { boardApi } from "@/features/workspace/api/boardApi";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { API_BASE_URL } from "@/shared/config/env";

const normalizeStatusKey = (value = "") => value.toLowerCase().replace(/[\s_]+/g, "");

export const getAssigneeId = (assignee) =>
  !assignee ? "" : typeof assignee === "string" ? assignee : assignee.id || assignee.userId || assignee.memberId || assignee.email || "";

const toFile = (file, fallback = {}, taskId) => ({
  id: file.fileId || file.id,
  name: file.fileName || file.name || fallback.name || "Unknown",
  size: file.fileSize || file.size || fallback.size || 0,
  type: file.fileType || file.type || fallback.type,
  // downloadPath tương đối với gốc API; mở bằng thẻ <a> nên cookie đăng nhập được gửi kèm.
  url: file.downloadPath ? new URL(file.downloadPath, new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : `${API_BASE_URL}/`, window.location.origin)).href : file.url,
  taskId: file.taskId || taskId,
});

/** "1.5 MB" từ số byte. */
export const formatFileSize = (bytes) => {
  if (!bytes) return "0 Bytes";
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${Math.round((bytes / 1024 ** i) * 100) / 100} ${sizes[i]}`;
};

/**
 * Chi tiết một task (modal): sửa tiêu đề/mô tả (lưu khi rời ô), hạn, trạng thái (= cột), độ ưu tiên, người được gán,
 * bình luận (thêm/sửa/xóa), tệp đính kèm (tải lên/xóa), xóa task (phải gõ "delete").
 * Người có thể gán gồm thành viên và trưởng nhóm, không gồm mentor.
 *
 * @param board  Các hàm từ useKanbanBoard: updateTaskFields, updateTaskAssignees, deleteTask, loadTaskComments,
 *               addTaskComment, updateTaskComment, deleteTaskComment.
 */
export const useTaskDetail = ({ task, members = [], groupDetail = null, columnMeta = {}, groupId = null, board, onClose, readOnly = false }) => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: "", assignees: [], dueDate: "", status: "", priority: "", description: "" });
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingContent, setEditingContent] = useState("");
  const queryClient = useQueryClient();
  const [uploadingFile, setUploadingFile] = useState(false);
  const loadCommentsRef = useRef(board?.loadTaskComments);
  useEffect(() => {
    loadCommentsRef.current = board?.loadTaskComments;
  });

  const getColumnIdByStatus = (status) =>
    Object.entries(columnMeta || {}).find(([colId, meta]) => normalizeStatusKey(meta?.title || colId) === normalizeStatusKey(status))?.[0] || "";

  useEffect(() => {
    if (!task) return;
    const due = String(task.dueDate || "").match(/^(\d{4}-\d{2}-\d{2})/);
    setForm({
      title: task.title || "",
      assignees: task.assignees || [],
      dueDate: due ? due[1] : "",
      status: task.columnId || getColumnIdByStatus(task.status || "") || Object.keys(columnMeta || {})[0] || "",
      priority: task.priority || "",
      description: task.description || "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, columnMeta]);

  // Giữ nội dung đang soạn khi một tab khác cập nhật công việc hoặc bình luận.
  useEffect(() => {
    setCommentText("");
    setEditingCommentId(null);
    setEditingContent("");
  }, [task?.id]);

  // Tệp đính kèm của task (lưu đệm theo task; mở lại task không tải lại). Lỗi thì coi như chưa có tệp.
  const filesKey = workspaceKeys.taskFiles(groupId, task?.id);
  const filesQuery = useQuery({
    ...workspaceQueries.taskFiles(groupId, task?.id),
    select: (list) => list.map((file) => toFile(file, { name: "Không rõ" }, task?.id)),
  });
  const files = filesQuery.data ?? task?.files ?? [];
  const loadingFiles = filesQuery.isLoading && Boolean(groupId && task?.id);
  const fetchFiles = () => queryClient.invalidateQueries({ queryKey: filesKey });

  useEffect(() => {
    if (!task?.id || typeof loadCommentsRef.current !== "function") return undefined;
    let cancelled = false;
    setCommentLoading(true);
    Promise.resolve(loadCommentsRef.current(task.id)).finally(() => !cancelled && setCommentLoading(false));
    return () => {
      cancelled = true;
    };
  }, [task?.id]);

  // Chỉ thêm trưởng nhóm, không thêm mentor: mentor không được gán task.
  const assignableMembers = useMemo(() => {
    const list = [...members];
    const leader = groupDetail?.leader;
    if (leader) {
      list.push({ id: leader.userId, userId: leader.userId, displayName: leader.displayName, email: leader.email, avatarUrl: leader.avatarUrl, role: leader.role || "leader" });
    }
    return list;
  }, [members, groupDetail]);

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  /** Lưu một trường văn bản khi rời ô (title, description). */
  const saveField = (field) => {
    if (!task || readOnly) return;
    const value = form[field] || "";
    if (value !== (task[field] || "")) board.updateTaskFields(task.id, { [field]: value });
  };

  const changeDueDate = (value) => {
    setField("dueDate", value);
    if (!readOnly && value && value !== String(task?.dueDate || "").slice(0, 10)) board.updateTaskFields(task.id, { dueDate: value });
  };

  /** Đổi trạng thái = chuyển task sang cột có id tương ứng. */
  const changeStatus = (columnId) => {
    if (readOnly || !task?.id) return;
    setField("status", columnId);
    board.updateTaskFields(task.id, { status: columnId });
  };

  const changePriority = (value) => {
    setField("priority", value);
    if (!readOnly) board.updateTaskFields(task.id, { priority: value });
  };

  const toggleAssignee = (member) =>
    setForm((prev) => {
      const id = getAssigneeId(member);
      const current = prev.assignees || [];
      return { ...prev, assignees: current.some((a) => getAssigneeId(a) === id) ? current.filter((a) => getAssigneeId(a) !== id) : [...current, member] };
    });

  const saveAssignees = () => board.updateTaskAssignees(task.id, (form.assignees || []).map(getAssigneeId).filter(Boolean));
  const clearAssignees = () => board.updateTaskAssignees(task.id, []);

  const addComment = () => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    board.addTaskComment(task.id, trimmed);
    setCommentText("");
  };

  const cancelEditComment = () => {
    setEditingCommentId(null);
    setEditingContent("");
  };

  const saveEditComment = () => {
    const trimmed = editingContent.trim();
    if (!trimmed || !editingCommentId) return;
    board.updateTaskComment(task.id, editingCommentId, trimmed);
    cancelEditComment();
  };

  const deleteComment = async (commentId) => {
    if (!commentId) return;
    const ok = await confirm({
      title: "Xóa bình luận này?",
      content: "Bạn có chắc chắn muốn xóa bình luận này không? Hành động này không thể hoàn tác.",
      okText: "Xóa",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;
    board.deleteTaskComment(task.id, commentId);
    if (editingCommentId === commentId) cancelEditComment();
  };

  const uploadFiles = async (fileList) => {
    const selected = Array.from(fileList || []);
    if (!selected.length || !groupId || !task?.id) return;
    setUploadingFile(true);
    try {
      await Promise.all(
        selected.map((file) => {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("taskId", task.id);
          // taskId nằm trong formData; API tải tệp dùng chung cho nhóm và task.
          return boardApi.uploadFile(groupId, formData);
        }),
      );
      notify.success("Tải lên tệp thành công.", undefined, { duration: 2000 });
      await fetchFiles();
    } catch (error) {
      notify.info("Tải tệp lên thất bại", getErrorMessage(error) || "Vui lòng thử lại.", { duration: 2000 });
    } finally {
      setUploadingFile(false);
    }
  };

  const deleteFile = async (fileId) => {
    const ok = await confirm({ title: "Xóa tệp này?", okText: "Xóa", danger: true });
    if (!ok) return;
    try {
      const file = files.find((f) => f.id === fileId);
      if (file?.taskId && groupId && task?.id) {
        await boardApi.removeFile(groupId, fileId);
        notify.success("Xóa file thành công", undefined, { duration: 2000 });
      }
    } catch (error) {
      notify.info("Xóa tệp thất bại", getErrorMessage(error) || "Vui lòng thử lại.", { duration: 2000 });
    } finally {
      // Bỏ khỏi bộ đệm (dữ liệu thô dùng fileId hoặc id).
      queryClient.setQueryData(filesKey, (prev) => (prev || []).filter((f) => (f.fileId || f.id) !== fileId));
    }
  };

  /** Xóa task: người dùng phải gõ đúng "delete" vào ô xác nhận. Trả true khi đã xóa. */
  const deleteTask = (typedConfirmation) => {
    if (String(typedConfirmation || "").toLowerCase() !== "delete") {
      notify.info("Lỗi xác thực", "Bạn phải nhập 'delete' để xác nhận.");
      return false;
    }
    board.deleteTask(task.id);
    onClose?.();
    return true;
  };

  /** Ảnh và tên người bình luận: ưu tiên dữ liệu của bình luận, sau đó tìm trong danh sách thành viên. */
  const getCommentAuthor = (comment) => {
    const userId = comment.userId || comment.authorId || comment.createdById || "";
    const member = assignableMembers.find((m) => m.id === userId || m.userId === userId || m.accountId === userId);
    return {
      userId,
      avatarUrl: comment.avatarUrl || member?.avatarUrl || member?.avatar || member?.photoURL || comment.authorAvatar,
      displayName: comment.displayName || member?.displayName || member?.name || comment.createdBy || "Người dùng",
    };
  };

  return {
    form,
    setField,
    saveField,
    changeDueDate,
    changeStatus,
    changePriority,
    assignableMembers,
    toggleAssignee,
    saveAssignees,
    clearAssignees,
    comments: task?.comments || [],
    commentLoading,
    commentText,
    setCommentText,
    addComment,
    editingCommentId,
    editingContent,
    setEditingContent,
    startEditComment: (comment) => {
      setEditingCommentId(comment.id);
      setEditingContent(comment.content || "");
    },
    cancelEditComment,
    saveEditComment,
    deleteComment,
    getCommentAuthor,
    files,
    loadingFiles,
    uploadingFile,
    uploadFiles,
    deleteFile,
    deleteTask,
    openProfile: (userId) => userId && navigate(`/profile/${userId}`),
    readOnly,
  };
};
