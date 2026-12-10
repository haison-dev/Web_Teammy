import { Paperclip, X } from "lucide-react";
import { MAX_FILES, formatFileSize } from "@/shared/utils/fileUtils";

// Ô chọn nhiều tệp kèm danh sách đã chọn; state lấy từ useFilePicker.
// Không bọc trong <label> của Field: bấm vào danh sách sẽ mở lại hộp chọn tệp.
export default function FilePicker({ picker, hint = `Tối đa ${MAX_FILES} tệp, mỗi tệp không quá 10 MB.` }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-ink">Tệp đính kèm</span>
      <label className="btn-outline cursor-pointer text-sm">
        <Paperclip size={16} /> Chọn tệp
        <input type="file" multiple className="hidden" onChange={(e) => { picker.addFiles(e.target.files); e.target.value = ""; }} />
      </label>
      {picker.files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {picker.files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 rounded-lg bg-sunken px-3 py-1.5 text-sm">
              <span className="truncate">{file.name} <span className="text-ink-faint">({formatFileSize(file.size)})</span></span>
              <button type="button" aria-label="Bỏ tệp" onClick={() => picker.removeFile(index)} className="text-ink-faint hover:text-rose-600"><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <span className="mt-1.5 block text-xs text-ink-faint">{hint}</span>
    </div>
  );
}
