import { useState } from "react";
import { notification } from "antd";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { downloadBlob } from "@/shared/utils/fileUtils";

/** Tải một tệp từ API về máy, ví dụ tệp mẫu import. */
export const useFileDownload = (request, fallbackName) => {
  const { t } = useTranslation();
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      downloadBlob(await request(), fallbackName);
    } catch {
      notification.error({
        message: t("downloadFailed") || "Failed to download template",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return { isDownloading, download };
};
