import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { deliverableQueries } from "@/features/deliverables/api/deliverableQueries";
import { requirementState } from "@/features/deliverables/utils/deliverableUtils";
import { groupBy } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";

/** Tab "Sản phẩm" của nhóm: yêu cầu nộp theo mốc, lịch sử các phiên bản, mở modal nộp (trưởng nhóm). */
export const useGroupDeliverables = (groupId) => {
  const query = useQuery(deliverableQueries.group(groupId));
  const [submitTarget, setSubmitTarget] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const items = (query.data ?? []).map((item) => ({
    ...item,
    state: requirementState(item),
    // Yêu cầu không cho nộp lại thì khóa sau phiên bản đầu tiên.
    submittable: item.canSubmit && (item.allowResubmit || item.submissions.length === 0),
  }));
  const milestones = [...groupBy(items, (item) => item.milestoneId)].map(([milestoneId, list]) => ({
    milestoneId,
    name: list[0].milestoneName,
    items: list,
  }));

  return {
    loading: query.isPending,
    error: query.error ? getErrorMessage(query.error, "Không tải được sản phẩm của nhóm.") : "",
    total: items.length,
    milestones,
    expandedId,
    toggleExpanded: (id) => setExpandedId((current) => (current === id ? null : id)),
    submitTarget,
    openSubmit: setSubmitTarget,
    closeSubmit: () => setSubmitTarget(null),
  };
};
