import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { matchingApi } from "@/features/matching/api/matchingApi";
import { matchingQueries } from "@/features/matching/api/matchingQueries";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

export const FORMATION_REASON_MAX = 500;

/**
 * Đề xuất gom nhóm cho sinh viên chưa có nhóm trong một học kỳ (điều phối viên).
 * Chỉ gọi backend khi bấm "Đề xuất"; kết quả luôn lấy mới để khớp danh sách sinh viên hiện tại.
 */
export function useTeamFormation(semesterId) {
  const [requestedFor, setRequestedFor] = useState(null);
  const active = Boolean(semesterId) && requestedFor === semesterId;
  const query = useQuery({ ...matchingQueries.formation(semesterId), enabled: active, retry: false, staleTime: 0, gcTime: 0 });

  return {
    preview: active ? query.data ?? null : null,
    version: query.dataUpdatedAt,
    loading: active && query.isFetching,
    error: active && query.error ? getErrorMessage(query.error, "Không tạo được đề xuất gom nhóm.") : "",
    request: () => (active ? query.refetch() : setRequestedFor(semesterId)),
    dismiss: () => setRequestedFor(null),
  };
}

/**
 * Bản nháp của đề xuất: điều phối viên đổi tên nhóm, đổi trưởng nhóm, bỏ nhóm không muốn tạo rồi xác nhận.
 * Backend kiểm tra lại toàn bộ (cùng ngành, sĩ số, sinh viên vẫn chưa có nhóm) khi xác nhận.
 */
export function useFormationDraft(preview, semesterId, onDone) {
  const client = useQueryClient();
  const [names, setNames] = useState({});
  const [leaders, setLeaders] = useState({});
  const [skipped, setSkipped] = useState(() => new Set());
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const groups = useMemo(
    () => preview.groups.map((group, index) => ({
      ...group,
      index,
      name: names[index] ?? group.suggestedName,
      leaderUserId: leaders[index] ?? group.leaderUserId,
      selected: !skipped.has(index),
    })),
    [preview.groups, names, leaders, skipped],
  );
  const selected = groups.filter((group) => group.selected);
  const trimmed = selected.map((group) => group.name.trim().toLowerCase());
  const nameError = trimmed.some((name) => !name)
    ? "Mỗi nhóm cần có tên."
    : new Set(trimmed).size !== trimmed.length ? "Tên nhóm không được trùng nhau." : "";

  const toggle = (index) => setSkipped((current) => {
    const next = new Set(current);
    if (!next.delete(index)) next.add(index);
    return next;
  });

  const confirm = async () => {
    if (!selected.length || nameError) return;
    setSubmitting(true);
    try {
      await matchingApi.formationConfirm({
        semesterId,
        reason: reason.trim() || null,
        groups: selected.map((group) => ({
          name: group.name.trim(),
          leaderUserId: group.leaderUserId,
          memberUserIds: group.members.map((member) => member.userId),
          roles: Object.fromEntries(group.members.filter((member) => member.role).map((member) => [member.userId, member.role])),
        })),
      });
      await Promise.all([groupKeys.lists(), ["groups", "monitoring"], ["matching"]].map((queryKey) => client.invalidateQueries({ queryKey })));
      notify.success(`Đã tạo ${selected.length} nhóm từ đề xuất.`);
      onDone();
    } catch (error) {
      notifyError(error, "Không tạo được nhóm từ đề xuất.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    groups,
    selectedCount: selected.length,
    nameError,
    reason,
    setReason,
    submitting,
    rename: (index, value) => setNames((current) => ({ ...current, [index]: value })),
    setLeader: (index, userId) => setLeaders((current) => ({ ...current, [index]: userId })),
    toggle,
    confirm,
  };
}
