import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { boardApi } from "@/features/workspace/api/boardApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";

const normalizeStatusKey = (value = "") => value.toLowerCase().replace(/[\s_]+/g, "");

export const getAssigneeId = (assignee) =>
  !assignee ? "" : typeof assignee === "string" ? assignee : assignee.id || assignee.userId || assignee.memberId || assignee.email || "";

const toFile = (file, fallback = {}, taskId) => ({
  id: file.fileId || file.id,
  name: file.fileName || file.name || fallback.name || "Unknown",
  size: file.fileSize || file.size || fallback.size || 0,
  type: file.fileType || file.type || fallback.type,
  url: file.fileURI || file.url || file.fileUrl,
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
  const { t } = useTranslation();
  const [form, setForm] = useState({ title: "", assignees: [], dueDate: "", status: "", priority: "", description: "" });
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingContent, setEditingContent] = useState("");
  const [files, setFiles] = useState([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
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
    setFiles(task.files || []);
    setCommentText("");
    setEditingCommentId(null);
    setEditingContent("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, columnMeta]);

  const fetchFiles = async () => {
    if (!groupId || !task?.id) return;
    setLoadingFiles(true);
    try {
      const res = await boardApi.listTaskFiles(groupId, task.id);
      setFiles((Array.isArray(res?.data) ? res.data : []).map((file) => toFile(file, { name: t("unknown") || "Unknown" }, task.id)));
    } catch {
      setFiles([]);
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (groupId && task?.id) fetchFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id, groupId]);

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
    board.updateTaskFields(task.id, { [field]: form[field] || "" });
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
      title: t("confirmDeleteComment") || "Delete this comment?",
      content: t("deleteCommentWarning") || "Are you sure you want to delete this comment? This action cannot be undone.",
      okText: t("delete") || "Delete",
      cancelText: t("cancel") || "Cancel",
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
      notify.success(t("filesUploadedSuccess") || "Files uploaded successfully", undefined, { duration: 2000 });
      await fetchFiles();
    } catch (error) {
      notify.info(t("failedUploadFiles") || "Failed to upload files", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again", { duration: 2000 });
    } finally {
      setUploadingFile(false);
    }
  };

  const deleteFile = async (fileId) => {
    const ok = await confirm({ title: t("confirmDeleteFile") || "Delete this file?", okText: t("delete") || "Delete", danger: true });
    if (!ok) return;
    try {
      const file = files.find((f) => f.id === fileId);
      if (file?.taskId && groupId && task?.id) {
        await boardApi.removeFile(groupId, fileId);
        notify.success(t("fileDeletedSuccess") || "File deleted successfully", undefined, { duration: 2000 });
      }
    } catch (error) {
      notify.info(t("failedDeleteFile") || "Failed to delete file", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again", { duration: 2000 });
    } finally {
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
    }
  };

  /** Xóa task: người dùng phải gõ đúng "delete" vào ô xác nhận. Trả true khi đã xóa. */
  const deleteTask = (typedConfirmation) => {
    if (String(typedConfirmation || "").toLowerCase() !== "delete") {
      notify.info(t("validationError") || "Validation Error", t("mustTypeDelete") || "You must type 'delete' to confirm.");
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
      displayName: comment.displayName || member?.displayName || member?.name || comment.createdBy || t("user") || "User",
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
