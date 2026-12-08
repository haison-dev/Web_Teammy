import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { meetingApi } from "@/features/meetings/api/meetingApi";
import { meetingKeys } from "@/features/meetings/api/meetingQueries";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import { useFormState } from "@/shared/hooks/useFormState";
import { formatSlot } from "@/features/meetings/utils/meetingUtils";

const EMPTY = { topic: "", meetingType: "in_person", location: "", meetingLink: "" };

const rules = {
  topic: [{ required: true, whitespace: true, message: "Vui lòng nhập chủ đề." }, { max: 200, message: "Tối đa 200 ký tự." }],
  location: [
    { max: 200, message: "Tối đa 200 ký tự." },
    { validator: (value, values) => (values.meetingType === "in_person" && !value?.trim() ? "Vui lòng nhập địa điểm." : undefined) },
  ],
  meetingLink: [
    { max: 500, message: "Tối đa 500 ký tự." },
    { validator: (value, values) => (values.meetingType === "online" && !/^https:\/\//i.test(value?.trim() || "") ? "Link họp phải bắt đầu bằng https://." : undefined) },
  ],
};

const RESPONSES = {
  confirm: { api: meetingApi.confirm, title: "Xác nhận lịch hẹn", okText: "Xác nhận", done: "Đã xác nhận lịch hẹn." },
  reject: { api: meetingApi.reject, title: "Từ chối lịch hẹn", okText: "Từ chối", done: "Đã từ chối lịch hẹn.", danger: true },
  cancel: { api: meetingApi.cancel, title: "Hủy lịch hẹn", okText: "Hủy lịch", done: "Đã hủy lịch hẹn.", danger: true },
};

/**
 * Thao tác trên lịch hẹn dùng chung cho mentor và nhóm: hộp thoại đặt lịch / sửa thông tin họp
 * và xác nhận, từ chối, hủy, dời lịch (chọn ô rảnh mới trên bảng tuần). Ghi xong làm mới mọi truy vấn lịch.
 * target: { startUtc } khi đặt mới, { meeting } khi sửa, null khi đóng.
 */
export const useMeetingActions = () => {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [rescheduling, setRescheduling] = useState(null); // lịch hẹn đang chờ chọn giờ mới trên bảng tuần
  const form = useFormState({ initialValues: EMPTY, rules });
  const refresh = () => queryClient.invalidateQueries({ queryKey: meetingKeys.all() });

  const openCreate = (startUtc) => {
    form.resetFields(EMPTY);
    setTarget({ startUtc });
  };

  const openEdit = (meeting) => {
    form.resetFields({
      topic: meeting.topic,
      meetingType: meeting.meetingType,
      location: meeting.location || "",
      meetingLink: meeting.meetingLink || "",
    });
    setTarget({ meeting });
  };

  const close = () => setTarget(null);

  // Đặt mới cần groupId và mentorId; sửa chỉ cần id của lịch hẹn.
  const submit = async ({ groupId, mentorId } = {}) => {
    try {
      const values = await form.validateFields();
      const body = {
        topic: values.topic.trim(),
        meetingType: values.meetingType,
        location: values.meetingType === "in_person" ? values.location.trim() : null,
        meetingLink: values.meetingType === "online" ? values.meetingLink.trim() : null,
      };
      setSaving(true);
      if (target.meeting) await meetingApi.update(target.meeting.bookingId, { ...body, rowVersion: target.meeting.rowVersion });
      else await meetingApi.create(groupId, { ...body, mentorId, startUtc: target.startUtc });
      notify.success(target.meeting ? "Đã cập nhật lịch hẹn." : "Đã gửi yêu cầu đặt lịch, chờ mentor xác nhận.");
      close();
      await refresh();
    } catch (error) {
      if (error.status === 409 && target?.meeting) close();
      notifyError(error, "Không thể lưu lịch hẹn.");
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  // Chọn một ô rảnh làm giờ mới cho lịch đang dời. Nhóm dời thì mentor phải xác nhận lại.
  const moveTo = async (startUtc) => {
    if (!rescheduling) return;
    const ok = await confirm({
      title: "Dời lịch hẹn",
      content: `Dời "${rescheduling.topic}" sang ${formatSlot(startUtc)}?`,
      okText: "Dời lịch",
      cancelText: "Đóng",
    });
    if (!ok) return;
    try {
      await meetingApi.reschedule(rescheduling.bookingId, startUtc, rescheduling.rowVersion);
      notify.success("Đã dời lịch hẹn.");
      setRescheduling(null);
    } catch (error) {
      if (error.status === 409) setRescheduling(null);
      notifyError(error, "Không thể dời lịch hẹn.");
    } finally {
      await refresh();
    }
  };

  const respond = async (kind, meeting) => {
    const { api, title, okText, done, danger } = RESPONSES[kind];
    if (!(await confirm({ title, content: `Lịch hẹn "${meeting.topic}" của nhóm ${meeting.groupName}.`, okText, cancelText: "Đóng", danger }))) return;
    try {
      await api(meeting.bookingId, meeting.rowVersion);
      notify.success(done);
    } catch (error) {
      notifyError(error, "Không thể xử lý lịch hẹn.");
    } finally {
      await refresh();
    }
  };

  return {
    target, saving, form, openCreate, openEdit, close, submit, respond,
    rescheduling, startReschedule: setRescheduling, stopReschedule: () => setRescheduling(null), moveTo,
  };
};
