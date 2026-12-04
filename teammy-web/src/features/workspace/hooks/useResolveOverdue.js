import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { milestoneApi } from "@/features/workspace/api/milestoneApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

/** Mốc để cộng thêm khi gia hạn nhanh: hạn hiện tại nếu còn ở tương lai, không thì hôm nay. */
const quickBaseDate = (milestone) => {
  const today = dayjs().startOf("day");
  const target = milestone?.targetDate ? dayjs(milestone.targetDate) : null;
  return target?.isValid() && target.isAfter(today) ? target : today;
};

/**
 * Xử lý milestone quá hạn: gia hạn (mode "extend") hoặc chuyển các mục chưa xong (mode "move")
 * sang milestone khác (destination "milestone") hoặc milestone mới (destination "new").
 *
 * @param overdue  Kết quả useMilestoneOverdueActions (extendDate, setExtendDate, handleExtendMilestone, overdueActions).
 */
export const useResolveOverdue = ({ open, groupId, milestone, overdue, onMoved, onClose }) => {
  const [mode, setMode] = useState("extend");
  const [destination, setDestination] = useState("milestone");
  const [targetMilestoneId, setTargetMilestoneId] = useState(null);
  const [newMilestoneName, setNewMilestoneName] = useState("");
  const [newMilestoneDate, setNewMilestoneDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode("extend");
    setDestination("milestone");
    setTargetMilestoneId(null);
    setNewMilestoneName("");
    setNewMilestoneDate("");
  }, [open]);

  const incompleteCount = milestone ? Math.max(0, Number(milestone.totalItems || 0) - Number(milestone.completedItems || 0)) : 0;
  const overdueCount = Number.isFinite(Number(overdue?.overdueActions?.overdueItems)) ? Number(overdue.overdueActions.overdueItems) : 0;

  const canSubmit = mode === "extend"
    ? Boolean(overdue?.extendDate)
    : incompleteCount > 0 && (destination === "milestone"
      ? Boolean(targetMilestoneId)
      : Boolean(newMilestoneName.trim() && newMilestoneDate && !dayjs(newMilestoneDate).isBefore(dayjs().startOf("day"))));

  const submit = async () => {
    if (!milestone || !groupId || !canSubmit || submitting || overdue?.extendLoading) return;
    if (mode === "extend") {
      if (await overdue?.handleExtendMilestone()) onClose?.();
      return;
    }
    setSubmitting(true);
    try {
      await milestoneApi.moveItems(
        groupId,
        milestone.milestoneId || milestone.id,
        destination === "milestone"
          ? { targetMilestoneId, createNewMilestone: false }
          : {
              createNewMilestone: true,
              targetMilestoneId: null,
              newMilestoneName: newMilestoneName.trim(),
              newMilestoneTargetDate: dayjs(newMilestoneDate).format("YYYY-MM-DD"),
            },
      );
      notify.success("Đã chuyển các mục");
      await onMoved?.();
      onClose?.();
    } catch (error) {
      notify.info("Hành động thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    mode,
    setMode,
    destination,
    setDestination,
    targetMilestoneId,
    setTargetMilestoneId,
    newMilestoneName,
    setNewMilestoneName,
    newMilestoneDate,
    setNewMilestoneDate,
    incompleteCount,
    overdueCount,
    helperText: mode === "extend" ? "Hành động này cập nhật ngày mục tiêu của milestone." : "Chỉ chuyển các mục chưa hoàn thành.",
    /** Gia hạn nhanh thêm n tuần. */
    extendByWeeks: (weeks) => overdue?.setExtendDate(quickBaseDate(milestone).add(weeks, "week").format("YYYY-MM-DD")),
    extendToEndOfMonth: () => overdue?.setExtendDate(quickBaseDate(milestone).endOf("month").format("YYYY-MM-DD")),
    canSubmit,
    submitting,
    submit,
  };
};
