import { deliverableApi } from "@/features/deliverables/api/deliverableApi";
import { useFileDownload } from "@/shared/hooks/useFileDownload";

/** Tải một tệp bài nộp của nhóm về máy. */
export const useDeliverableFile = (groupId, file) =>
  useFileDownload(() => deliverableApi.downloadFile(groupId, file.fileId), file.fileName);
