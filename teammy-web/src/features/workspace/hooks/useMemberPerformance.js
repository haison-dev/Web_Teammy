import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { useWorkspaceRealtime } from "@/features/workspace/hooks/useWorkspaceRealtime";
import { getErrorMessage } from "@/shared/api/apiError";

/** Khoảng thời gian chọn nhanh. */
export const PERFORMANCE_RANGES = [
  { key: "all", label: "Toàn bộ" },
  { key: "7d", label: "7 ngày" },
  { key: "30d", label: "30 ngày" },
  { key: "custom", label: "Tùy chọn" },
];

export const PERFORMANCE_LEVELS = {
  excellent: { label: "Xuất sắc", tone: "green" },
  good: { label: "Tốt", tone: "blue" },
  fair: { label: "Đạt", tone: "amber" },
  needs_improvement: { label: "Cần cải thiện", tone: "rose" },
  no_data: { label: "Chưa có dữ liệu", tone: "neutral" },
};

const toParams = (range, custom) => {
  const today = dayjs().format("YYYY-MM-DD");
  if (range === "7d") return { from: dayjs().subtract(6, "day").format("YYYY-MM-DD"), to: today };
  if (range === "30d") return { from: dayjs().subtract(29, "day").format("YYYY-MM-DD"), to: today };
  if (range === "custom") return { from: custom.from || undefined, to: custom.to || undefined };
  return {};
};

/**
 * Đánh giá hiệu suất thành viên (GET /groups/:id/tracking/performance): điểm 0–100, khối lượng theo độ phức tạp,
 * tỉ lệ hoàn thành, đúng hạn, đóng góp và danh sách việc của từng người. Tự tải lại khi bảng công việc đổi (realtime).
 */
export const useMemberPerformance = ({ groupId, enabled = true }) => {
  const [range, setRange] = useState("all");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const queryClient = useQueryClient();
  const [expandedId, setExpandedId] = useState(null);

  const params = useMemo(() => toParams(range, custom), [range, custom]);
  const query = useQuery({
    ...workspaceQueries.performance(groupId, params),
    enabled: Boolean(groupId) && enabled,
    placeholderData: keepPreviousData,
  });
  const data = query.data ?? null;
  const error = query.error ? getErrorMessage(query.error) || "Không tải được đánh giá thành viên." : "";
  // Vòng chờ chỉ khi đổi khoảng thời gian; tải lại ngầm theo realtime không bật.
  const loading = query.isLoading || (query.isFetching && query.isPlaceholderData);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: workspaceKeys.performance(groupId) });

  // Ai đó giao việc, kéo thẻ hay bình luận thì cập nhật lại ngầm.
  useWorkspaceRealtime(groupId, ["task", "column", "comment"], invalidate, { enabled });

  return {
    loading,
    error,
    team: data?.team || null,
    members: data?.members || [],
    range,
    setRange,
    custom,
    setCustom: (field, value) => setCustom((prev) => ({ ...prev, [field]: value })),
    expandedId,
    toggleMember: (memberId) => setExpandedId((prev) => (prev === memberId ? null : memberId)),
    reload: () => query.refetch(),
  };
};
