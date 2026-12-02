import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { groupApi } from "@/features/groups/api/groupApi";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { useAuthStore } from "@/features/auth/store/authStore";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import { useFormState } from "@/shared/hooks/useFormState";

export const GROUP_NAME_MAX = 100;
export const GROUP_DESCRIPTION_MAX = 500;
const DEFAULT_SIZE = { min: 4, max: 6 };

/**
 * Tạo nhóm mới (sinh viên). Người tạo thành trưởng nhóm; chuyên ngành của nhóm lấy theo người tạo (backend tự gán).
 * Quy định lấy từ học kỳ đang hoạt động: số thành viên tối đa trong [sizeMin, sizeMax], chỉ tạo được trong thời gian
 * lập nhóm (window). Tạo xong thì bài giới thiệu cá nhân của người tạo bị gỡ (backend).
 *
 * onCreated(groupId): gọi sau khi tạo thành công.
 */
export const useCreateGroup = ({ onCreated } = {}) => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [selectWindow, setSelectWindow] = useState(null); // { start, end, isOpen }
  const [policyLoading, setPolicyLoading] = useState(false);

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

  // Mở form thì tải quy định của học kỳ đang hoạt động.
  useEffect(() => {
    if (!open) return undefined;
    let mounted = true;
    setPolicyLoading(true);
    semesterApi
      .getActive()
      .then((res) => {
        if (!mounted) return;
        const policy = res?.data?.policy;
        if (!policy) {
          setSelectWindow(null);
          return;
        }
        const min = policy.desiredGroupSizeMin || DEFAULT_SIZE.min;
        const max = Math.max(min, policy.desiredGroupSizeMax || DEFAULT_SIZE.max);
        setSize({ min, max });
        const current = Number(form.getFieldValue("maxMembers"));
        if (current < min || current > max) form.setFieldValue("maxMembers", Math.min(max, Math.max(min, 5)));
        const start = dayjs(policy.teamSelfSelectStart);
        const end = dayjs(policy.teamSelfSelectEnd);
        const today = dayjs().startOf("day");
        setSelectWindow({ start, end, isOpen: !today.isBefore(start, "day") && !today.isAfter(end, "day") });
      })
      .catch(() => mounted && setSelectWindow(null))
      .finally(() => mounted && setPolicyLoading(false));
    return () => {
      mounted = false;
    };
    // Chỉ tải lại khi mở form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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
