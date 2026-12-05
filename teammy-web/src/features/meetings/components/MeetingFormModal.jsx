import Modal from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";
import { MEETING_TYPES, formatSlot } from "@/features/meetings/utils/meetingUtils";

// Hộp thoại đặt lịch (đã chọn ô giờ) hoặc sửa thông tin họp. Logic ở useMeetingActions.
export default function MeetingFormModal({ actions, onSubmit }) {
  const { target, form, saving } = actions;
  const editing = Boolean(target?.meeting);
  const online = form.values.meetingType === "online";

  return (
    <Modal
      open={Boolean(target)}
      onClose={actions.close}
      title={editing ? "Sửa thông tin lịch hẹn" : "Đặt lịch hẹn"}
      description={target && formatSlot(editing ? target.meeting.startUtc : target.startUtc)}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={actions.close}>
            Đóng
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={onSubmit}>
            {editing ? "Lưu" : "Gửi yêu cầu"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Chủ đề" error={form.errors.topic}>
          <input className="field-input" placeholder="Ví dụ: Góp ý báo cáo tuần 3" {...form.bind("topic")} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(MEETING_TYPES).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => form.setFieldValue("meetingType", value)}
              className={form.values.meetingType === value ? "btn-primary" : "btn-outline"}
            >
              {label}
            </button>
          ))}
        </div>
        {online ? (
          <Field label="Link họp" hint="Link Meet, Zoom hoặc Teams do hai bên tự tạo." error={form.errors.meetingLink}>
            <input className="field-input" placeholder="https://meet.google.com/..." {...form.bind("meetingLink")} />
          </Field>
        ) : (
          <Field label="Địa điểm" error={form.errors.location}>
            <input className="field-input" placeholder="Ví dụ: Phòng 305, tòa Alpha" {...form.bind("location")} />
          </Field>
        )}
      </div>
    </Modal>
  );
}
