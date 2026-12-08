import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { semesterQueries } from "@/features/semesters/api/semesterQueries";
import { DEFAULT_GROUP_SIZE } from "@/features/semesters/utils/semesterUtils";
import { todoKeys } from "@/features/todos/api/todoQueries";
import { useAuthStore } from "@/features/auth/store/authStore";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import { useFormState } from "@/shared/hooks/useFormState";

export const GROUP_NAME_MAX = 100;
export const GROUP_DESCRIPTION_MAX = 500;

/**
 * Tạo nhóm mới (sinh viên). Người tạo thành trưởng nhóm; chuyên ngành của nhóm lấy theo người tạo (backend tự gán).
 * Quy định lấy từ học kỳ đang hoạt động: số thành viên tối đa trong [sizeMin, sizeMax], chỉ tạo được trong thời gian
 * lập nhóm (window). Tạo xong thì bài giới thiệu cá nhân của người tạo bị gỡ (backend).
 *
 * onCreated(groupId): gọi sau khi tạo thành công.
 */
export const useCreateGroup = ({ onCreated } = {}) => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Quy định của học kỳ đang hoạt động (tải khi mở form, lưu đệm dùng chung).
  const activeQuery = useQuery({ ...semesterQueries.active(), enabled: open });
  const policy = activeQuery.data?.policy || null;
  const policyLoading = open && activeQuery.isLoading;
  const size = useMemo(() => {
    if (!policy) return DEFAULT_GROUP_SIZE;
    const min = policy.desiredGroupSizeMin || DEFAULT_GROUP_SIZE.min;
    return { min, max: Math.max(min, policy.desiredGroupSizeMax || DEFAULT_GROUP_SIZE.max) };
  }, [policy]);
  /** { start, end, isOpen } hoặc null nếu chưa có quy định. */
  const selectWindow = useMemo(() => {
    if (!policy) return null;
    const start = dayjs(policy.teamSelfSelectStart);
    const end = dayjs(policy.teamSelfSelectEnd);
    const today = dayjs().startOf("day");
    return { start, end, isOpen: !today.isBefore(start, "day") && !today.isAfter(end, "day") };
  }, [policy]);

  const form = useFormState({
    initialValues: { name: "", description: "", maxMembers: 5 },
    rules: {
      name: [
        { required: true, whitespace: true, message: "Vui lòng nhập tên nhóm." },
        { max: GROUP_NAME_MAX, message: `Tên nhóm tối đa ${GROUP_NAME_MAX} ký tự.` },
      ],
      description: [{ max: GROUP_DESCRIPTION_MAX, message: `Mô tả tối đa ${GROUP_DESCRIPTION_MAX} ký tự.` }],
      maxMembers: [
        {
          validator: (value) =>
            value < size.min || value > size.max ? `Số thành viên phải từ ${size.min} đến ${size.max}.` : undefined,
        },
      ],
    },
  });

  // Có quy định thì đưa số thành viên về trong khoảng cho phép.
  useEffect(() => {
    if (!open || !policy) return;
    const current = Number(form.getFieldValue("maxMembers"));
    if (current < size.min || current > size.max) form.setFieldValue("maxMembers", Math.min(size.max, Math.max(size.min, 5)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, policy, size]);

  const close = () => {
    if (submitting) return;
    setOpen(false);
    form.resetFields({ name: "", description: "", maxMembers: 5 });
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (submitting) return;
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    setSubmitting(true);
    try {
      const res = await groupApi.create({
        name: values.name.trim(),
        description: values.description.trim(),
        maxMembers: Number(values.maxMembers),
      });
      notify.success("Đã tạo nhóm", `Bạn là trưởng nhóm "${values.name.trim()}".`);
      queryClient.invalidateQueries({ queryKey: groupKeys.lists() });
      queryClient.invalidateQueries({ queryKey: todoKeys.all() });
      setOpen(false);
      form.resetFields({ name: "", description: "", maxMembers: 5 });
      onCreated?.(res?.data?.groupId || res?.data?.id || res?.data);
    } catch (error) {
      notifyError(error, "Tạo nhóm thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    open,
    openForm: () => setOpen(true),
    close,
    form,
    submit,
    submitting,
    sizeMin: size.min,
    sizeMax: size.max,
    /** Thời gian lập nhóm của học kỳ: { start, end (dayjs), isOpen }; null nếu chưa có quy định. */
    selectWindow,
    policyLoading,
    majorName: userInfo?.majorName || "",
    leaderName: userInfo?.displayName || userInfo?.email || "",
  };
};
