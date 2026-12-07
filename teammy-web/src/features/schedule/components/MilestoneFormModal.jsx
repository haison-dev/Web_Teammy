import Modal from "@/shared/components/Modal";
import Field, { CharCounter } from "@/shared/components/ui/Field";
import { useMilestoneForm } from "@/features/schedule/hooks/useMilestoneForm";

// Thêm hoặc sửa một mốc (Review 1, Review 2, Bảo vệ...). Logic: useMilestoneForm.
export default function MilestoneFormModal({ semesterId, milestone, nextOrder, onSaved, onClose }) {
  const { form, saving, submit, kindLocked } = useMilestoneForm({ semesterId, milestone, nextOrder, onSaved });
  const { errors } = form;

  return (
    <Modal
      open
      onClose={onClose}
      title={milestone ? "Sửa mốc" : "Thêm mốc"}
      description="Mốc là các đợt chính thức do nhà trường quy định trong học kỳ."
      footer={
        <>
          <button type="button" className="btn-outline" onClick={onClose}>Hủy</button>
          <button type="submit" form="milestone-form" className="btn-primary" disabled={saving}>{saving ? "Đang lưu…" : "Lưu mốc"}</button>
        </>
      }
    >
      <form id="milestone-form" onSubmit={submit} className="space-y-4">
        <Field label="Tên mốc" error={errors.name} aside={<CharCounter value={form.values.name} max={200} />}>
          <input className="field-input" placeholder="Ví dụ: Review 1" {...form.bind("name")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Loại mốc" error={errors.kind} hint={kindLocked ? "Mốc đã có buổi nên không đổi loại được." : "Review có giảng viên; bảo vệ chỉ có ngày và phòng."}>
            <select className="field-input" disabled={kindLocked} {...form.bind("kind")}>
              <option value="review">Review</option>
              <option value="defense">Bảo vệ</option>
            </select>
          </Field>
          <Field label="Thứ tự" error={errors.sortOrder}>
            <input className="field-input" type="number" min={1} max={100} {...form.bind("sortOrder")} />
          </Field>
          <Field label="Từ ngày" error={errors.startDate}>
            <input className="field-input" type="date" {...form.bind("startDate")} />
          </Field>
          <Field label="Đến ngày" error={errors.endDate}>
            <input className="field-input" type="date" {...form.bind("endDate")} />
          </Field>
        </div>
        <Field label="Mô tả ngắn" error={errors.description} aside={<CharCounter value={form.values.description} max={1000} />}>
          <textarea className="field-input min-h-24" placeholder="Nội dung cần chuẩn bị, yêu cầu của đợt..." {...form.bind("description")} />
        </Field>
      </form>
    </Modal>
  );
}
