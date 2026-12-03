import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { feedbackApi } from "@/features/feedback/api/feedbackApi";
import { feedbackKeys, feedbackQueries } from "@/features/feedback/api/feedbackQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";
import { FEEDBACK_STATUSES, getFeedbackId, getFeedbackStatus } from "@/features/feedback/utils/feedbackUtils";

/** Tìm mảng phản hồi trong nhiều dạng phản hồi khác nhau (data, items, data.items...). */
const findFirstArray = (obj, depth = 0) => {
  if (!obj || typeof obj !== "object" || depth > 3) return null;
  if (Array.isArray(obj)) return obj;
  for (const value of Object.values(obj)) {
    if (Array.isArray(value)) return value;
    const nested = findFirstArray(value, depth + 1);
    if (nested) return nested;
  }
  return null;
};

const SEARCH_FIELDS = ["summary", "details", "category", "blockers", "nextSteps", "acknowledgedNote", "note", "mentorName"];

/**
 * Tab phản hồi của mentor cho nhóm: danh sách (phân trang, lọc trạng thái, tìm kiếm),
 * mentor được phân công gửi/sửa/xóa phản hồi, nhóm cập nhật trạng thái.
 * Nhóm đã đóng thì không gửi thêm phản hồi (isGroupClosed).
 */
export const useFeedbackTab = ({ groupId, isMentor = false, groupDetail = null }) => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [sendOpen, setSendOpen] = useState(false);
  const [editingFeedback, setEditingFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const groupStatus = String(groupDetail?.status || "").toLowerCase();
  const isGroupClosed = groupStatus.includes("closed") && !groupStatus.includes("pending_close") && !groupStatus.includes("pending-close");

  // Chỉ mentor có trong danh sách mentor của nhóm mới được gửi/sửa/xóa.
  const isAssignedMentor = useMemo(() => {
    if (!isMentor || !groupDetail || !userInfo?.email) return false;
    const email = userInfo.email.toLowerCase();
    return (Array.isArray(groupDetail.mentors) ? groupDetail.mentors : []).some(
      (mentor) => (mentor.email || mentor.userEmail || "").toLowerCase() === email,
    );
  }, [isMentor, groupDetail, userInfo]);

  // Trang phản hồi theo bộ lọc trạng thái (lưu đệm theo trang; đổi trang giữ trang cũ trong lúc tải).
  const status = String(statusFilter || "").toLowerCase().trim();
  const params = { page, pageSize, status: FEEDBACK_STATUSES.includes(status) ? status : undefined };
  const feedbackQuery = useQuery({ ...feedbackQueries.list(groupId, params), placeholderData: keepPreviousData });
  useQueryError(feedbackQuery.error, (error) => logger.error("Failed to fetch feedback:", error));
  const payload = feedbackQuery.error ? null : feedbackQuery.data;
  const feedbackList = useMemo(() => (Array.isArray(payload) ? payload : findFirstArray(payload) || []), [payload]);
  const totalItems =
    Number(payload?.totalItems || payload?.total || payload?.totalCount || payload?.page?.totalElements || payload?.meta?.total || 0) ||
    feedbackList.length;
  const loading = feedbackQuery.isFetching;
  // Sau khi gửi/sửa/xóa/đổi trạng thái: làm mới mọi trang phản hồi của nhóm (và bộ đếm ở dashboard mentor).
  const fetchFeedback = () => queryClient.invalidateQueries({ queryKey: feedbackKeys.all(groupId) });

  useEffect(() => {
    setPage(1);
  }, [groupId, statusFilter]);

  const notifyFailure = (error, fallback) => {
    const message = getErrorMessage(error) || fallback;
    notify.info("Lỗi", typeof message === "string" ? message : JSON.stringify(message));
  };

  const requireAssignedMentor = (message) => {
    if (isAssignedMentor) return true;
    notify.info("Không có quyền", message);
    return false;
  };

  /** Gửi phản hồi mới. Ném lỗi khi thất bại để form giữ nguyên dữ liệu. */
  const sendFeedback = async (values) => {
    if (!requireAssignedMentor("Chỉ mentor được phân công mới có thể gửi phản hồi")) return;
    setSubmitting(true);
    try {
      await feedbackApi.create(groupId, values);
      await fetchFeedback();
      setSendOpen(false);
      notify.success("Gửi phản hồi thành công.");
    } catch (error) {
      notifyFailure(error, "Gửi phản hồi thất bại");
      throw error;
    } finally {
      setSubmitting(false);
    }
  };

  const updateFeedback = async (values) => {
    if (!editingFeedback) return;
    if (!requireAssignedMentor("Chỉ mentor được phân công mới có thể sửa phản hồi")) return;
    setSubmitting(true);
    try {
      await feedbackApi.update(groupId, getFeedbackId(editingFeedback), values);
      await fetchFeedback();
      setEditingFeedback(null);
      notify.success("Cập nhật feedback thành công");
    } catch (error) {
      if (error?.status === 409) notify.info("Lỗi", "Feedback đã được giải quyết");
      else notifyFailure(error, "Cập nhật phản hồi thất bại");
      throw error;
    } finally {
      setSubmitting(false);
    }
  };

  /** Nhóm cập nhật trạng thái phản hồi kèm ghi chú. values: { status, note }. */
  const updateStatus = async (feedbackId, values) => {
    try {
      await feedbackApi.updateStatus(groupId, feedbackId, values);
      await fetchFeedback();
      notify.success("Cập nhật trạng thái thành công");
    } catch (error) {
      notifyFailure(error, "Cập nhật trạng thái thất bại");
      throw error;
    }
  };

  const deleteFeedback = async (feedback) => {
    const ok = await confirm({
      title: "Xác nhận xóa",
      content: "Bạn có chắc chắn muốn xóa feedback này không?",
      okText: "Xóa",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok || !requireAssignedMentor("Chỉ mentor được phân công mới có thể xóa phản hồi")) return;
    setSubmitting(true);
    try {
      await feedbackApi.remove(groupId, getFeedbackId(feedback));
      await fetchFeedback();
      notify.success("Xóa feedback thành công");
    } catch (error) {
      if (error?.status === 409) notify.info("Lỗi", "Chỉ feedback đã gửi mới có thể xóa");
      else notifyFailure(error, "Xóa phản hồi thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  const searchLower = searchQuery.toLowerCase().trim();
  const filteredFeedback = feedbackList.filter((feedback) => {
    const mentorText = feedback.mentor?.displayName || feedback.mentor?.name || feedback.mentor?.email || "";
    const matchesSearch =
      !searchLower ||
      SEARCH_FIELDS.some((field) => String(feedback[field] || "").toLowerCase().includes(searchLower)) ||
      mentorText.toLowerCase().includes(searchLower);
    const filter = statusFilter.toLowerCase().trim();
    const raw = String(feedback.status || "").toLowerCase().trim();
    // "submitted" chỉ khớp đúng giá trị gốc; các trạng thái khác so theo giá trị đã chuẩn hóa.
    const matchesStatus = filter === "all" || (filter === "submitted" ? raw === "submitted" : raw && getFeedbackStatus(raw) === filter);
    return matchesSearch && matchesStatus;
  });

  return {
    loading,
    feedback: filteredFeedback,
    totalItems,
    page,
    pageSize,
    setPage,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    isAssignedMentor,
    isGroupClosed,
    canSendFeedback: isAssignedMentor && !isGroupClosed,
    submitting,
    sendOpen,
    openSend: () => setSendOpen(true),
    closeSend: () => setSendOpen(false),
    sendFeedback,
    editingFeedback,
    openEdit: setEditingFeedback,
    closeEdit: () => setEditingFeedback(null),
    updateFeedback,
    updateStatus,
    deleteFeedback,
  };
};
