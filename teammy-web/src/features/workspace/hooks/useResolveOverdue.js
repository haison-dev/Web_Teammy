import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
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
  const { t } = useTranslation();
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

  const canSubmit =
    mode === "extend"
      ? Boolean(overdue?.extendDate)
      : destination === "milestone"
        ? Boolean(targetMilestoneId)
        : Boolean(newMilestoneName.trim() && newMilestoneDate);

  const submit = async () => {
    if (!milestone || !groupId) return;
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
      notify.success(t("itemsMoved") || "Items moved");
      onMoved?.();
      onClose?.();
    } catch (error) {
      notify.info(t("actionFailed") || "Action failed", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again.");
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
    helperText: mode === "extend" ? t("extendHelper") || "This updates the milestone target date." : t("moveItemsHelper") || "Moves only incomplete items.",
    /** Gia hạn nhanh thêm n tuần. */
    extendByWeeks: (weeks) => overdue?.setExtendDate(quickBaseDate(milestone).add(weeks, "week").format("YYYY-MM-DD")),
    extendToEndOfMonth: () => overdue?.setExtendDate(quickBaseDate(milestone).endOf("month").format("YYYY-MM-DD")),
    canSubmit,
    submitting,
    submit,
  };
};
