import { useCallback, useMemo } from "react";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { getErrorMessage } from "@/shared/api/apiError";

/**
 * Kích hoạt nhóm (khóa nhóm cho học kỳ). Chỉ người có quyền sửa, nhóm chưa active/closed,
 * và nhóm phải có đề tài cùng mentor.
 */
export const useGroupActivation = ({ group, t, id, setGroup }) => {
  const canActivateGroup = useMemo(() => {
    if (!group) return false;
    const status = String(group.status || "").toLowerCase();
    return Boolean(group.canEdit) && status !== "active" && status !== "closed";
  }, [group]);

  const handleActivateGroup = useCallback(async () => {
    if (!group || !canActivateGroup) return;

    const hasMentor = Array.isArray(group?.mentors) && group.mentors.length > 0;
    if (!group.topicId || !hasMentor) {
      notify.info(
        t("cannotActivateGroup") || "Cannot activate group",
        t("groupMustSelectTopicAndMentor") || "Group must select a topic and mentor before confirming.",
        { duration: 5000 },
      );
      return;
    }

    const ok = await confirm({
      title: t("confirmActivateGroup") || "Confirm activate group?",
      content:
        t("confirmActivateGroupMessage") ||
        "Once activated, your group will be locked for this semester. Do you want to continue?",
      okText: t("confirm") || "Confirm",
      cancelText: t("cancel") || "Cancel",
    });
    if (!ok) return;

    try {
      await groupApi.activate(id || group.id);
      notify.success(t("groupActivated") || "Group activated successfully");
      setGroup((prev) => (prev ? { ...prev, status: "active", statusText: "active" } : prev));
    } catch (error) {
      // Backend trả 409 kèm lý do khi nhóm chưa đủ điều kiện kích hoạt.
      notify.info(
        error?.status === 409 ? t("cannotActivateGroup") || "Cannot activate group" : t("error") || "Error",
        getErrorMessage(error) || t("failedToActivateGroup") || "Failed to activate group. Please try again.",
        { duration: 6000 },
      );
    }
  }, [group, canActivateGroup, t, id, setGroup]);

  return { canActivateGroup, handleActivateGroup };
};
