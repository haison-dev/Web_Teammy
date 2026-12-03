import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import { useFormState } from "@/shared/hooks/useFormState";

export const REASON_MAX = 500;

const TITLES = {
  place: "Xếp sinh viên vào nhóm",
  transfer: "Chuyển sinh viên sang nhóm khác",
  remove: "Loại thành viên khỏi nhóm",
};

const TOASTS = {
  place: "Đã xếp sinh viên vào nhóm.",
  transfer: "Đã chuyển sinh viên sang nhóm mới.",
  remove: "Đã loại thành viên khỏi nhóm.",
};

const isOpenGroup = (group) => group.status !== "closed" && group.currentMembers < group.maxMembers;

/**
 * Điều phối thành viên nhóm (moderator): xếp sinh viên lẻ vào nhóm, chuyển nhóm, loại thành viên.
 * Mọi thao tác bắt buộc nhập lý do; backend kiểm tra cùng ngành, cùng kỳ, sĩ số và ghi nhật ký.
 *
 * start(type, { user, groupId, semesterId }): mở hộp thoại.
 *   place: user = sinh viên lẻ (userId, majorName), semesterId = học kỳ đang xem.
 *   transfer / remove: groupId = nhóm hiện tại, user = thành viên (userId, displayName).
 */
export const useGroupIntervention = () => {
  const queryClient = useQueryClient();
  const [request, setRequest] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const groupsQuery = useQuery({ ...groupQueries.list(), enabled: Boolean(request) });
  const form = useFormState({
    initialValues: { targetGroupId: "", reason: "" },
    rules: {
      targetGroupId: [{ validator: (value) => (request?.type !== "remove" && !value ? "Vui lòng chọn nhóm." : undefined) }],
      reason: [
        { required: true, whitespace: true, message: "Vui lòng nhập lý do can thiệp." },
        { max: REASON_MAX, message: `Lý do tối đa ${REASON_MAX} ký tự.` },
      ],
    },
  });

  const targetGroups = useMemo(() => {
    if (!request || request.type === "remove") return [];
    const groups = groupsQuery.data ?? [];
    const source = groups.find((group) => String(group.id) === String(request.groupId));
    const semesterId = request.semesterId ?? source?.semester?.semesterId;
    const majorName = request.type === "place" ? request.user.majorName : source?.major?.majorName;
    return groups.filter((group) => isOpenGroup(group)
      && String(group.id) !== String(request.groupId)
      && (!semesterId || group.semester?.semesterId === semesterId)
      && (!majorName || !group.major?.majorName || group.major.majorName === majorName));
  }, [request, groupsQuery.data]);

  const start = (type, context) => {
    form.resetFields();
    setRequest({ type, ...context });
  };
  const close = () => setRequest(null);

  const send = ({ targetGroupId, reason }) => {
    const { type, user, groupId } = request;
    if (type === "place") return groupApi.placeStudent(targetGroupId, { userId: user.userId, reason });
    if (type === "transfer") return groupApi.transferMember(groupId, user.userId, { targetGroupId, reason });
    return groupApi.removeMemberAsModerator(groupId, user.userId, { reason });
  };

  const submit = async () => {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      await send(values);
      notify.success(TOASTS[request.type]);
      // Nhóm, danh sách thành viên và danh sách sinh viên chưa có nhóm đều đã đổi.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: groupKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: ["group"] }),
      ]);
      close();
    } catch (error) {
      notifyError(error, "Không thực hiện được thao tác.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    request,
    title: request ? TITLES[request.type] : "",
    form,
    targetGroups,
    groupsLoading: groupsQuery.isLoading,
    submitting,
    start,
    close,
    submit,
  };
};
