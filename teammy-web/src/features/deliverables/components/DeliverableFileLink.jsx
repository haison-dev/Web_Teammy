import { Download, Paperclip } from "lucide-react";
import { useDeliverableFile } from "@/features/deliverables/hooks/useDeliverableFile";
import { formatFileSize } from "@/shared/utils/fileUtils";

// Một tệp trong bài nộp, bấm để tải. Logic: useDeliverableFile.
export default function DeliverableFileLink({ groupId, file }) {
  const { download, isDownloading } = useDeliverableFile(groupId, file);
  return (
    <button type="button" onClick={download} disabled={isDownloading} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline disabled:opacity-60 dark:text-brand-300">
      <Paperclip size={14} className="shrink-0" /> {file.fileName}
      <span className="font-normal text-ink-faint">({formatFileSize(file.sizeBytes)})</span>
      <Download size={13} className="shrink-0" />
    </button>
  );
}
