import { useSubmitWork } from "@/features/requests/hooks/useSubmitWork";
import FilePicker from "@/shared/components/FilePicker";
import { MAX_FILES } from "@/shared/utils/fileUtils";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { Field } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";

export default function SubmitWorkModal({ groupId, request, onClose }) {
  const f = useSubmitWork({ groupId, request, onDone: onClose });
  const { form } = f;
  const resubmit = request.status === "changes_requested";
  return (
    <Modal
      open
      onClose={f.submitting ? undefined : f.close}
      title={resubmit ? "Nộp lại bài" : "Nộp bài"}
      description={request.title}
      size="max-w-xl"
      footer={
        <>
          <button type="button" onClick={f.close} disabled={f.submitting} className={BUTTON_SECONDARY}>Hủy</button>
          <button type="button" onClick={f.submit} disabled={f.submitting} className={BUTTON_PRIMARY}>{f.submitting ? "Đang nộp..." : "Nộp bài"}</button>
        </>
      }
    >
      <div className="space-y-4">
        <FilePicker picker={f.picker} hint={`Tối đa ${MAX_FILES} tệp, mỗi tệp không quá 10 MB (pdf, docx, zip, ảnh...).`} />
        <Field label="Hoặc dán link (Google Docs, GitHub...)" error={form.errors.linkUrl}>
          <input className={FIELD_CLASS} placeholder="https://" {...form.bind("linkUrl")} />
        </Field>
        <Field label="Ghi chú cho mentor (không bắt buộc)" error={form.errors.note}>
          <textarea rows={3} className={FIELD_CLASS} placeholder={resubmit ? "Đã sửa những điểm nào theo nhận xét?" : ""} {...form.bind("note")} />
        </Field>
      </div>
    </Modal>
  );
}
