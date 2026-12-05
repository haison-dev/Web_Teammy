import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { requestApi } from "@/features/requests/api/requestApi";
import { requestKeys, requestQueries } from "@/features/requests/api/requestQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import logger from "@/shared/utils/logger";

/**
 * Tab "Yêu cầu" của nhóm: mentor được phân công giao và hủy yêu cầu, duyệt bài nộp;
 * thành viên nhóm nộp bài (canSubmit). Nhóm đã đóng thì chỉ xem.
 */
export const useRequestsTab = ({ groupId, isMentor = false, canSubmit = false, groupDetail = null }) => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);

  const query = useQuery(requestQueries.list(groupId));
  useQueryError(query.error, (error) => logger.error("Không tải được yêu cầu của mentor:", error));
  const requests = query.data ?? [];

  const status = String(groupDetail?.status || "").toLowerCase();
  const isGroupClosed = status === "closed";

  // Chỉ mentor có trong danh sách mentor của nhóm mới được giao yêu cầu và duyệt bài.
  const isAssignedMentor = useMemo(() => {
    if (!isMentor || !userInfo?.email) return false;
    const email = userInfo.email.toLowerCase();
    return (groupDetail?.mentors ?? []).some((mentor) => (mentor.email || mentor.userEmail || "").toLowerCase() === email);
  }, [isMentor, groupDetail, userInfo]);

  const keyword = search.toLowerCase().trim();
  const filtered = requests.filter(
    (item) =>
      (!statusFilter || item.status === statusFilter) &&
      (!keyword || `${item.title} ${item.description || ""} ${item.mentorName}`.toLowerCase().includes(keyword)),
  );

  const cancelRequest = async (request) => {
    const ok = await confirm({
      title: "Hủy yêu cầu",
      content: `Hủy yêu cầu "${request.title}"? Nhóm sẽ không nộp bài cho yêu cầu này nữa.`,
      okText: "Hủy yêu cầu",
      cancelText: "Giữ lại",
      danger: true,
    });
    if (!ok) return;
    try {
      await requestApi.cancel(groupId, request.requestId);
      await queryClient.invalidateQueries({ queryKey: requestKeys.all(groupId) });
      notify.success("Đã hủy yêu cầu.");
    } catch (error) {
      notifyError(error, "Hủy yêu cầu thất bại");
    }
  };

  return {
    loading: query.isLoading,
    requests: filtered,
    total: requests.length,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    canCreate: isAssignedMentor && !isGroupClosed,
    canReview: isAssignedMentor && !isGroupClosed,
    canSubmit: canSubmit && !isGroupClosed,
    expandedId,
    toggleExpanded: (id) => setExpandedId((current) => (current === id ? null : id)),
    createOpen,
    openCreate: () => setCreateOpen(true),
    closeCreate: () => setCreateOpen(false),
    submitTarget,
    openSubmit: setSubmitTarget,
    closeSubmit: () => setSubmitTarget(null),
    reviewTarget,
    openReview: setReviewTarget,
    closeReview: () => setReviewTarget(null),
    cancelRequest,
  };
};
