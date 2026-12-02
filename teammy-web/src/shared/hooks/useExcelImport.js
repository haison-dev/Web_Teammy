import { useState } from "react";
import { getErrorMessage } from "@/shared/api/apiError";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { notify } from "@/shared/feedback/feedbackStore";
import { getImportMessage, showImportResult } from "@/shared/utils/importResult";

/**
 * Import tệp Excel: gửi tệp, báo kết quả rồi tải lại danh sách.
 *
 * @param options.importFile    API nhận tệp, trả ResponseData.
 * @param options.onImported    Được gọi sau khi import thành công, thường để tải lại danh sách.
 * @param options.failedMessage Câu dự phòng khi import thất bại.
 *
 * Trả về:
 *   startImport(file) — gọi trực tiếp với File.
 *   inputProps        — gắn vào <input type="file" {...inputProps} />.
 */
export const useExcelImport = ({ importFile, onImported, failedMessage }) => {
  const { t } = useTranslation();
  const [isImporting, setIsImporting] = useState(false);

  const startImport = async (file) => {
    if (!file) return;
    setIsImporting(true);
    try {
      const { data } = await importFile(file);
      const hasDialog = showImportResult(data, t);
      notify.success((!hasDialog && getImportMessage(data)) || t("importSuccess") || "Imported successfully");
      await onImported?.();
    } catch (error) {
      notify.error(getErrorMessage(error, failedMessage || t("importFailed") || "Import failed"));
    } finally {
      setIsImporting(false);
    }
  };

  const inputProps = {
    type: "file",
    accept: ".xlsx,.xls",
    disabled: isImporting,
    onChange: (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      startImport(file);
    },
  };

  return { isImporting, startImport, inputProps };
};
