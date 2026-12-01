import { useState } from "react";
import { notification } from "antd";
import { getErrorMessage } from "@/shared/api/apiError";
import { useTranslation } from "@/shared/hooks/useTranslation";
import {
  getImportMessage,
  showImportResultModal,
} from "@/shared/components/showImportResultModal";

/**
 * Cấu hình cho <Upload> import tệp Excel: gửi tệp, báo kết quả rồi tải lại danh sách.
 *
 * @param options.importFile    API nhận tệp, trả ResponseData.
 * @param options.onImported    Được gọi sau khi import thành công, thường để tải lại danh sách.
 * @param options.failedMessage Câu dự phòng khi import thất bại.
 */
export const useExcelImport = ({ importFile, onImported, failedMessage }) => {
  const { t } = useTranslation();
  const [isImporting, setIsImporting] = useState(false);

  const customRequest = async ({ file, onSuccess, onError }) => {
    setIsImporting(true);
    try {
      const { data } = await importFile(file);
      const hasModal = showImportResultModal(data, t);
      notification.success({
        message: (!hasModal && getImportMessage(data)) || t("importSuccess") || "Imported successfully",
      });
      await onImported?.();
      onSuccess?.(null, file);
    } catch (error) {
      notification.error({
        message: getErrorMessage(error, failedMessage || t("importFailed") || "Import failed"),
      });
      onError?.(error);
    } finally {
      setIsImporting(false);
    }
  };

  return { isImporting, uploadProps: { showUploadList: false, customRequest } };
};
