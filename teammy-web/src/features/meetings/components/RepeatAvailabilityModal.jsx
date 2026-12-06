import Modal from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";
import { MAX_REPEAT_WEEKS } from "@/features/meetings/utils/meetingUtils";

// Chép giờ rảnh của tuần đang xem sang các tuần sau. Logic ở useMentorSchedule.
export default function RepeatAvailabilityModal({ repeat }) {
  return (
    <Modal
      open={repeat.open}
      onClose={repeat.close}
      title="Lặp lại giờ rảnh"
      description="Chép các giờ rảnh của tuần đang xem sang những tuần tiếp theo."
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={repeat.close}>
            Đóng
          </button>
          <button type="button" className="btn-primary" disabled={repeat.saving} onClick={repeat.submit}>
            {repeat.saving ? "Đang chép..." : "Lặp lại"}
          </button>
        </>
      }
    >
      <Field label="Số tuần lặp lại" hint="Giờ đã qua và giờ rảnh đã có ở các tuần sau được giữ nguyên. Muốn nghỉ một ngày thì mở tuần đó và bấm tên ngày để bỏ cả ngày.">
        <select className="field-input" value={repeat.weeks} onChange={(e) => repeat.setWeeks(Number(e.target.value))}>
          {Array.from({ length: MAX_REPEAT_WEEKS }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} tuần sau
            </option>
          ))}
        </select>
      </Field>
    </Modal>
  );
}
