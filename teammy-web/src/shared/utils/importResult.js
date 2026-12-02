import { showDialog } from "@/shared/feedback/feedbackStore";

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

/** Tóm tắt số dòng và lý do bỏ qua, dạng dữ liệu để giao diện tự hiển thị. */
export const summarizeImportResult = (result) => ({
  total: toCount(result?.total),
  created: toCount(result?.created),
  updated: toCount(result?.updated),
  skipped: toCount(result?.skipped),
  errors: toCount(result?.errors),
  skippedRows: getSkippedRows(result).map((item) => ({
    row: item?.row ?? "-",
    message: item?.message ?? item?.reason ?? "",
  })),
});

/** Hiện hộp thoại liệt kê các dòng bị bỏ qua. Trả về false khi không có dòng nào để hiện. */
export const showImportResult = (result, t) => {
  const summary = summarizeImportResult(result);
  if (!summary.skippedRows.length) return false;

  const lines = [
    `Total: ${summary.total} · Created: ${summary.created} · Updated: ${summary.updated}`,
    `Skipped: ${summary.skipped} · Errors: ${summary.errors}`,
    "",
    t("skippedReasons") || "Skipped reasons",
    ...summary.skippedRows.map(({ row, message }) => (message ? `Row ${row}: ${message}` : `Row ${row}`)),
  ];
  showDialog({ title: t("importResult") || "Import result", content: lines.join("\n") });
  return true;
};
