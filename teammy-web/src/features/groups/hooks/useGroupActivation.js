import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { todoKeys } from "@/features/todos/api/todoQueries";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { getErrorMessage } from "@/shared/api/apiError";

/**
 * Kích hoạt nhóm (khóa nhóm cho học kỳ). Chỉ người có quyền sửa, nhóm chưa active/closed,
 * và nhóm phải có đề tài cùng mentor.
 */
export const useGroupActivation = ({ group, id, setGroup }) => {
  const queryClient = useQueryClient();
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
        "Không thể xác nhận nhóm",
        "Nhóm cần chọn đề tài và mentor trước khi xác nhận.",
        { duration: 5000 },
      );
      return;
    }

    const ok = await confirm({
      title: "Xác nhận kích hoạt nhóm?",
      content:
        "Khi kích hoạt, thông tin nhóm sẽ được cố định cho học kỳ này. Bạn có chắc chắn muốn tiếp tục?",
      okText: "Xác nhận",
      cancelText: "Hủy",
    });
    if (!ok) return;

    try {
      await groupApi.activate(id || group.id);
      notify.success("Kích hoạt nhóm thành công");
      setGroup((prev) => (prev ? { ...prev, status: "active", statusText: "active" } : prev));
      // Trạng thái nhóm hiện ở "Nhóm của tôi" và việc cần làm.
      queryClient.invalidateQueries({ queryKey: groupKeys.lists() });
      queryClient.invalidateQueries({ queryKey: todoKeys.all() });
    } catch (error) {
      // Backend trả 409 kèm lý do khi nhóm chưa đủ điều kiện kích hoạt.
      notify.info(
        error?.status === 409 ? "Không thể xác nhận nhóm" : "Lỗi",
        getErrorMessage(error) || "Kích hoạt nhóm thất bại. Vui lòng thử lại.",
        { duration: 6000 },
      );
    }
  }, [group, canActivateGroup, id, setGroup, queryClient]);

  return { canActivateGroup, handleActivateGroup };
};
