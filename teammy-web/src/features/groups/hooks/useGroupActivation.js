import { useCallback, useMemo } from "react";
import { Modal, notification } from "antd";
import { groupApi } from "@/features/groups/api/groupApi";
import { getErrorMessage } from "@/shared/api/apiError";

export const useGroupActivation = ({ group, t, id, setGroup }) => {
  const canActivateGroup = useMemo(() => {
    if (!group) return false;
    const status = String(group.status || "").toLowerCase();
    return Boolean(group.canEdit) && status !== "active" && status !== "closed";
  }, [group]);

  const handleActivateGroup = useCallback(() => {
    if (!group || !canActivateGroup) return;

    const mentors = Array.isArray(group?.mentors) ? group.mentors : [];
    const hasMentor = mentors.length > 0;

    // FE guard: must have topic + mentor before calling API
    if (!group.topicId || !hasMentor) {
      notification.info({
        message: t("cannotActivateGroup") || "Cannot activate group",
        description:
          t("groupMustSelectTopicAndMentor") ||
          "Group must select a topic and mentor before confirming.",
        placement: "topRight",
        duration: 5,
      });
      return;
    }

    Modal.confirm({
      title: t("confirmActivateGroup") || "Confirm activate group?",
      content:
        t("confirmActivateGroupMessage") ||
        "Once activated, your group will be locked for this semester. Do you want to continue?",
      okText: t("confirm") || "Confirm",
      cancelText: t("cancel") || "Cancel",
      okButtonProps: { type: "primary" },
      onOk: async () => {
        try {
          await groupApi.activate(id || group.id);
          notification.success({
            message: t("groupActivated") || "Group activated successfully",
            placement: "topRight",
          });
          setGroup((prev) =>
            prev
              ? {
                  ...prev,
                  status: "active",
                  statusText: "active",
                }
              : prev
          );
        } catch (error) {
          // Backend trả 409 kèm lý do khi nhóm chưa đủ điều kiện kích hoạt.
          const isNotReady = error?.status === 409;
          notification.info({
            message: isNotReady
              ? t("cannotActivateGroup") || "Cannot activate group"
              : t("error") || "Error",
            description:
              getErrorMessage(error) ||
              t("failedToActivateGroup") ||
              "Failed to activate group. Please try again.",
            placement: "topRight",
            duration: 6,
          });
        }
      },
    });
  }, [group, canActivateGroup, t, id, setGroup]);

  return { canActivateGroup, handleActivateGroup };
};



