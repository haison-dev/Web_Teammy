import { Paperclip, X } from "lucide-react";
import { useSubmitWork } from "@/features/requests/hooks/useSubmitWork";
import { MAX_FILES, formatFileSize } from "@/features/requests/utils/requestUtils";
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
        <Field label="Tệp đính kèm" hint={`Tối đa ${MAX_FILES} tệp, mỗi tệp không quá 10 MB (pdf, docx, zip, ảnh...).`}>
          <label className="btn-outline cursor-pointer text-sm">
            <Paperclip size={16} /> Chọn tệp
            <input type="file" multiple className="hidden" onChange={(e) => { f.addFiles(e.target.files); e.target.value = ""; }} />
          </label>
          {f.files.length > 0 && (
            <ul className="mt-2 space-y-1">
              {f.files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 rounded-lg bg-sunken px-3 py-1.5 text-sm">
                  <span className="truncate">{file.name} <span className="text-ink-faint">({formatFileSize(file.size)})</span></span>
                  <button type="button" aria-label="Bỏ tệp" onClick={() => f.removeFile(index)} className="text-ink-faint hover:text-rose-600"><X size={14} /></button>
                </li>
              ))}
            </ul>
          )}
        </Field>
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
