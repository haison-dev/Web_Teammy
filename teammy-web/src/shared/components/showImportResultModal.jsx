import { Modal } from "antd";

const toCount = (value) => (Array.isArray(value) ? value.length : Number(value) || 0);

const getSkippedRows = (result) =>
  Array.isArray(result?.skippedReasons) ? result.skippedReasons : [];

/** Câu tóm tắt của kết quả import: ưu tiên "message", sau đó là lý do các dòng bị bỏ qua. */
export const getImportMessage = (result) =>
  result?.message?.trim?.() ||
  getSkippedRows(result)
    .map((row) => row?.message ?? row?.reason ?? "")
    .filter((text) => typeof text === "string" && text.trim())
    .join("\n");

/** Hiện bảng các dòng bị bỏ qua. Trả về false khi không có dòng nào để hiện. */
export const showImportResultModal = (result, t) => {
  const skippedRows = getSkippedRows(result);
  if (!skippedRows.length) return false;

  const summary = [
    ["Total", result.total],
    ["Created", result.created],
    ["Updated", result.updated],
    ["Skipped", result.skipped],
    ["Errors", result.errors],
  ];

  Modal.info({
    title: t("importResult") || "Import result",
    centered: true,
    content: (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
          {summary.map(([label, value]) => (
            <div key={label}>{`${label}: ${toCount(value)}`}</div>
          ))}
        </div>
        <div className="border-t border-gray-200 pt-2 text-sm font-semibold text-gray-700">
          {t("skippedReasons") || "Skipped reasons"}
        </div>
        <div className="max-h-64 overflow-y-auto pr-2">
          {skippedRows.map((item, index) => {
            const row = item?.row ?? "-";
            const message = item?.message ?? item?.reason ?? "";
            return (
              <div key={`${row}-${index}`} className="text-gray-700">
                {message ? `Row ${row}: ${message}` : `Row ${row}`}
              </div>
            );
          })}
        </div>
      </div>
    ),
  });
  return true;
};
