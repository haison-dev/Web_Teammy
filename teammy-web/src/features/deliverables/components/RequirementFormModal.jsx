import Modal from "@/shared/components/Modal";
import Field, { CharCounter } from "@/shared/components/ui/Field";
import { REQUIREMENT_KINDS } from "@/features/deliverables/utils/deliverableUtils";
import { useRequirementForm } from "@/features/deliverables/hooks/useRequirementForm";

// Thêm hoặc sửa một yêu cầu nộp của mốc. Logic: useRequirementForm.
export default function RequirementFormModal({ milestone, requirement, nextOrder, onSaved, onClose }) {
  const { form, saving, submit, kindLocked } = useRequirementForm({ milestone, requirement, nextOrder, onSaved });
  const { errors } = form;

  return (
    <Modal
      open
      onClose={onClose}
      title={requirement ? "Sửa yêu cầu nộp" : "Thêm yêu cầu nộp"}
      description={`Sản phẩm nhóm cần nộp cho ${milestone.name}.`}
      footer={
        <>
          <button type="button" className="btn-outline" onClick={onClose}>Hủy</button>
          <button type="submit" form="requirement-form" className="btn-primary" disabled={saving}>{saving ? "Đang lưu…" : "Lưu yêu cầu"}</button>
        </>
      }
    >
      <form id="requirement-form" onSubmit={submit} className="space-y-4">
        <Field label="Tên yêu cầu" error={errors.name} aside={<CharCounter value={form.values.name} max={200} />}>
          <input className="field-input" placeholder="Ví dụ: Báo cáo SRS" {...form.bind("name")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Loại bài nộp" error={errors.kind} hint={kindLocked ? "Đã có bài nộp nên không đổi loại được." : undefined}>
            <select className="field-input" disabled={kindLocked} {...form.bind("kind")}>
              {Object.entries(REQUIREMENT_KINDS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Thứ tự" error={errors.sortOrder}>
            <input className="field-input" type="number" min={1} max={100} {...form.bind("sortOrder")} />
          </Field>
          <Field label="Hạn nộp (giờ của bạn)" error={errors.dueLocal}>
            <input className="field-input" type="datetime-local" {...form.bind("dueLocal")} />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-semibold text-ink">
            <input type="checkbox" checked={form.values.allowResubmit} onChange={(e) => form.setFieldValue("allowResubmit", e.target.checked)} />
            Cho phép nộp lại
          </label>
        </div>
        <Field label="Mô tả ngắn" error={errors.description} aside={<CharCounter value={form.values.description} max={1000} />}>
          <textarea className="field-input min-h-24" placeholder="Yêu cầu về nội dung, định dạng..." {...form.bind("description")} />
        </Field>
      </form>
    </Modal>
  );
}
