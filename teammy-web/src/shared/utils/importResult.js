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
export const showImportResult = (result) => {
  const summary = summarizeImportResult(result);
  if (!summary.skippedRows.length) return false;

  const lines = [
    `Total: ${summary.total} · Created: ${summary.created} · Updated: ${summary.updated}`,
    `Skipped: ${summary.skipped} · Errors: ${summary.errors}`,
    "",
    "Lý Do Bỏ Qua",
    ...summary.skippedRows.map(({ row, message }) => (message ? `Dòng ${row}: ${message}` : `Dòng ${row}`)),
  ];
  showDialog({ title: "Kết quả nhập", content: lines.join("\n") });
  return true;
};
