import { KIND_HINTS } from "@/features/deliverables/utils/deliverableUtils";
import { useDeliverableSubmit } from "@/features/deliverables/hooks/useDeliverableSubmit";
import FilePicker from "@/shared/components/FilePicker";
import Modal from "@/shared/components/Modal";
import Field, { CharCounter } from "@/shared/components/ui/Field";

// Trưởng nhóm nộp sản phẩm (hoặc phiên bản mới) cho một yêu cầu. Logic: useDeliverableSubmit.
export default function DeliverableSubmitModal({ groupId, requirement, onClose }) {
  const f = useDeliverableSubmit({ groupId, requirement, onDone: onClose });
  const { form } = f;
  const { kind } = requirement;
  return (
    <Modal
      open
      onClose={f.submitting ? undefined : f.close}
      title={requirement.submissions.length ? "Nộp phiên bản mới" : "Nộp sản phẩm"}
      description={`${requirement.name} · ${KIND_HINTS[kind]}`}
      size="max-w-xl"
      footer={
        <>
          <button type="button" className="btn-outline" onClick={f.close} disabled={f.submitting}>Hủy</button>
          <button type="button" className="btn-primary" onClick={f.submit} disabled={f.submitting}>{f.submitting ? "Đang nộp…" : "Nộp"}</button>
        </>
      }
    >
      <div className="space-y-4">
        {kind !== "link" && <FilePicker picker={f.picker} />}
        {kind !== "file" && (
          <Field label="Link bài nộp" error={form.errors.linkUrl}>
            <input className="field-input" placeholder="https://" {...form.bind("linkUrl")} />
          </Field>
        )}
        {kind === "file" && form.errors.linkUrl && <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">{form.errors.linkUrl}</p>}
        <Field label="Ghi chú (không bắt buộc)" error={form.errors.note} aside={<CharCounter value={form.values.note} max={1000} />}>
          <textarea rows={3} className="field-input" {...form.bind("note")} />
        </Field>
      </div>
    </Modal>
  );
}
