// Trạng thái của yêu cầu do backend suy ra từ vòng nộp bài, duyệt.
export const REQUEST_STATUS = {
  open: { label: "Chờ nhóm nộp", tone: "blue" },
  submitted: { label: "Chờ mentor duyệt", tone: "amber" },
  changes_requested: { label: "Cần sửa", tone: "rose" },
  approved: { label: "Đã đạt", tone: "emerald" },
  cancelled: { label: "Đã hủy", tone: "slate" },
};

export const REQUEST_FILTERS = Object.entries(REQUEST_STATUS).map(([value, { label }]) => ({ value, label }));

export const DECISION_LABEL = { approved: "Đạt", changes_requested: "Cần sửa" };

export const MAX_FILES = 5;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** Nhóm cần làm gì tiếp: nộp lần đầu hoặc nộp lại sau khi mentor yêu cầu sửa. */
export const canSubmitWork = (status) => status === "open" || status === "changes_requested";

/** Lần nộp mới nhất đang chờ mentor duyệt (chưa có kết quả). */
export const findPendingSubmission = (submissions = []) => submissions.find((item) => !item.review) ?? null;

export const formatFileSize = (bytes) => {
  if (!bytes) return "0 KB";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};
