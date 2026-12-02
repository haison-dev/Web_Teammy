import { useState } from "react";
import { notify } from "@/shared/feedback/feedbackStore";
import { downloadBlob } from "@/shared/utils/fileUtils";

/** Tải một tệp từ API về máy, ví dụ tệp mẫu import. */
export const useFileDownload = (request, fallbackName) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      downloadBlob(await request(), fallbackName);
    } catch {
      notify.error("Tải mẫu thất bại");
    } finally {
      setIsDownloading(false);
    }
  };

  return { isDownloading, download };
};
