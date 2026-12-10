import dayjs from "dayjs";

export const REQUIREMENT_KINDS = {
  file: { label: "Tệp" },
  link: { label: "Link" },
  any: { label: "Tệp hoặc link" },
};

export const KIND_HINTS = {
  file: "Nhóm phải nộp ít nhất một tệp.",
  link: "Nhóm phải nộp link https://.",
  any: "Nhóm nộp tệp, link hoặc cả hai.",
};

// Giờ theo người xem: input datetime-local và dayjs đều dùng múi giờ trình duyệt.
export const formatDue = (value) => (value ? dayjs(value).format("HH:mm DD/MM/YYYY") : "");
export const toLocalInput = (value) => (value ? dayjs(value).format("YYYY-MM-DDTHH:mm") : "");
export const toUtcIso = (localValue) => dayjs(localValue).toISOString();

export const isPastDue = (dueUtc) => Boolean(dueUtc) && dayjs(dueUtc).isBefore(dayjs());

/** Trạng thái của một yêu cầu đối với nhóm: submitted | overdue (chưa nộp, qua hạn) | pending. */
export const requirementState = ({ submissions = [], dueUtc }) =>
  submissions.length > 0 ? "submitted" : isPastDue(dueUtc) ? "overdue" : "pending";
