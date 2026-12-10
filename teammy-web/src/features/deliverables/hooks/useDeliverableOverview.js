import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { deliverableApi } from "@/features/deliverables/api/deliverableApi";
import { deliverableQueries, invalidateDeliverables } from "@/features/deliverables/api/deliverableQueries";
import { usePermission } from "@/features/auth/hooks/usePermission";
import { getErrorMessage } from "@/shared/api/apiError";
import { confirm, notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const NONE = [];

/**
 * Yêu cầu nộp của học kỳ và bảng nhóm × yêu cầu cho trang Lịch đồ án.
 * Không có quyền schedule.manage (admin xem chỉ đọc) thì chỉ xem.
 */
export const useDeliverableOverview = (semesterId) => {
  const queryClient = useQueryClient();
  const canEdit = usePermission("schedule.manage");
  const query = useQuery(deliverableQueries.semester(semesterId));
  const [modal, setModal] = useState(null);

  const requirements = query.data?.requirements ?? NONE;
  const groups = query.data?.groups ?? NONE;

  // Trạng thái mỗi ô: statuses chỉ chứa yêu cầu đã nộp.
  const rows = groups.map((group) => ({
    groupId: group.groupId,
    groupName: group.groupName,
    statuses: new Map((group.statuses ?? NONE).map((s) => [s.requirementId, s])),
  }));

  const removeRequirement = async (requirement) => {
    if (!await confirm({ title: "Xóa yêu cầu", content: `Xóa yêu cầu "${requirement.name}"? Yêu cầu đã có bài nộp thì không xóa được.`, okText: "Xóa", danger: true })) return;
    try {
      await deliverableApi.removeRequirement(requirement.requirementId);
      await invalidateDeliverables(queryClient);
      notify.success("Đã xóa yêu cầu.");
    } catch (error) {
      notifyError(error, "Không xóa được yêu cầu.");
    }
  };

  return {
    canEdit,
    loading: query.isPending && Boolean(semesterId),
    error: query.error ? getErrorMessage(query.error, "Không tải được sản phẩm của học kỳ.") : "",
    requirements,
    requirementsOf: (milestoneId) => requirements.filter((r) => r.milestoneId === milestoneId),
    rows,
    modal,
    openRequirement: (milestone, requirement = null, nextOrder = 1) => setModal({ milestone, requirement, nextOrder }),
    closeRequirement: () => setModal(null),
    removeRequirement,
  };
};
