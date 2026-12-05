import { useRequestForm } from "@/features/requests/hooks/useRequestForm";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { Field } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";

export default function CreateRequestModal({ open, groupId, onClose }) {
  const f = useRequestForm({ groupId, onDone: onClose });
  const { form } = f;
  return (
    <Modal
      open={open}
      onClose={f.submitting ? undefined : f.close}
      title="Giao yêu cầu cho nhóm"
      description="Nhóm sẽ nộp tệp hoặc link cho yêu cầu này; bạn duyệt Đạt hoặc yêu cầu sửa."
      size="max-w-xl"
      footer={
        <>
          <button type="button" onClick={f.close} disabled={f.submitting} className={BUTTON_SECONDARY}>Hủy</button>
          <button type="button" onClick={f.submit} disabled={f.submitting} className={BUTTON_PRIMARY}>{f.submitting ? "Đang giao..." : "Giao yêu cầu"}</button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Tiêu đề" error={form.errors.title}>
          <input className={FIELD_CLASS} placeholder="Ví dụ: Viết tài liệu SRS" {...form.bind("title")} />
        </Field>
        <Field label="Mô tả (không bắt buộc)" error={form.errors.description} hint="Nêu rõ nội dung cần có, mẫu tham khảo, tiêu chí đạt.">
          <textarea rows={4} className={FIELD_CLASS} {...form.bind("description")} />
        </Field>
        <Field label="Hạn nộp (không bắt buộc)" error={form.errors.dueDate}>
          <input type="date" className={FIELD_CLASS} {...form.bind("dueDate")} />
        </Field>
      </div>
    </Modal>
  );
}
