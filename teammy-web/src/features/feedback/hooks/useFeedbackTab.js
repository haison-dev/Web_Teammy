import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { feedbackApi } from "@/features/feedback/api/feedbackApi";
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
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const [feedbackList, setFeedbackList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [totalItems, setTotalItems] = useState(0);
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

  const fetchFeedback = async (pageParam = page, statusParam = statusFilter) => {
    setLoading(true);
    try {
      const status = String(statusParam || "").toLowerCase().trim();
      const payload = (
        await feedbackApi.list(groupId, { page: pageParam, pageSize, status: FEEDBACK_STATUSES.includes(status) ? status : undefined })
      ).data;
      const list = Array.isArray(payload) ? payload : findFirstArray(payload) || [];
      setFeedbackList(list);
      const total = Number(payload?.totalItems || payload?.total || payload?.totalCount || payload?.page?.totalElements || payload?.meta?.total || 0);
      setTotalItems(total || list.length);
    } catch (error) {
      logger.error("Failed to fetch feedback:", error);
      setFeedbackList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!groupId) return;
    fetchFeedback(1, statusFilter);
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, statusFilter]);

  const notifyFailure = (error, fallbackKey, fallback) => {
    const message = getErrorMessage(error) || t(fallbackKey) || fallback;
    notify.info(t("error") || "Error", typeof message === "string" ? message : JSON.stringify(message));
  };

  const requireAssignedMentor = (key, fallback) => {
    if (isAssignedMentor) return true;
    notify.info(t("unauthorized") || "Unauthorized", t(key) || fallback);
    return false;
  };

  /** Gửi phản hồi mới. Ném lỗi khi thất bại để form giữ nguyên dữ liệu. */
  const sendFeedback = async (values) => {
    if (!requireAssignedMentor("onlyAssignedMentorCanSendFeedback", "Only assigned mentor can send feedback")) return;
    setSubmitting(true);
    try {
      await feedbackApi.create(groupId, values);
      await fetchFeedback();
      setSendOpen(false);
      notify.success(t("feedbackSent") || "Feedback sent successfully");
    } catch (error) {
      notifyFailure(error, "sendFeedbackFailed", "Failed to send feedback");
      throw error;
    } finally {
      setSubmitting(false);
    }
  };

  const updateFeedback = async (values) => {
    if (!editingFeedback) return;
    if (!requireAssignedMentor("onlyAssignedMentorCanEditFeedback", "Only assigned mentor can edit feedback")) return;
    setSubmitting(true);
    try {
      await feedbackApi.update(groupId, getFeedbackId(editingFeedback), values);
      await fetchFeedback();
      setEditingFeedback(null);
      notify.success(t("feedbackUpdated") || "Feedback updated successfully");
    } catch (error) {
      if (error?.status === 409) notify.info(t("error") || "Error", t("feedbackAlreadyResolved") || "Feedback already resolved");
      else notifyFailure(error, "updateFeedbackFailed", "Failed to update feedback");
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
      notify.success(t("statusUpdated") || "Status updated successfully");
    } catch (error) {
      notifyFailure(error, "updateStatusFailed", "Failed to update status");
      throw error;
    }
  };

  const deleteFeedback = async (feedback) => {
    const ok = await confirm({
      title: t("confirmDelete") || "Confirm Delete",
      content: t("confirmDeleteFeedback") || "Are you sure you want to delete this feedback?",
      okText: t("delete") || "Delete",
      cancelText: t("cancel") || "Cancel",
      danger: true,
    });
    if (!ok || !requireAssignedMentor("onlyAssignedMentorCanDeleteFeedback", "Only assigned mentor can delete feedback")) return;
    setSubmitting(true);
    try {
      await feedbackApi.remove(groupId, getFeedbackId(feedback));
      await fetchFeedback();
      notify.success(t("feedbackDeleted") || "Feedback deleted successfully");
    } catch (error) {
      if (error?.status === 409) notify.info(t("error") || "Error", t("onlySubmittedFeedbackCanBeDeleted") || "Only submitted feedback can be deleted");
      else notifyFailure(error, "deleteFeedbackFailed", "Failed to delete feedback");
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
    setPage: (next) => {
      setPage(next);
      fetchFeedback(next);
    },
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
