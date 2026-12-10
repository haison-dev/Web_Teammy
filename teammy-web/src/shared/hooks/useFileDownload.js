import { useState } from "react";
import { downloadBlob } from "@/shared/utils/fileUtils";
import { notifyError } from "@/shared/utils/notifyError";

/** Tải một tệp từ API về máy, ví dụ tệp mẫu import hoặc tệp bài nộp. */
export const useFileDownload = (request, fallbackName) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      downloadBlob(await request(), fallbackName);
    } catch (error) {
      notifyError(error, "Tải tệp thất bại.");
    } finally {
      setIsDownloading(false);
    }
  };

  return { isDownloading, download };
};
