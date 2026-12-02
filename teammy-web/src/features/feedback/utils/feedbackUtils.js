export const FEEDBACK_STATUSES = ["submitted", "acknowledged", "follow_up_requested", "resolved"];
/** Trạng thái mà nhóm được phép chuyển phản hồi sang. */
export const FEEDBACK_UPDATE_STATUSES = ["acknowledged", "follow_up_requested", "resolved"];
export const FEEDBACK_CATEGORIES = ["projectProgress", "codeQuality", "technicalSkills", "teamwork", "other"];

const STATUS_ALIASES = {
  submitted: ["submitted"],
  acknowledged: ["acknowledged", "đã xác nhận"],
  resolved: ["resolved", "đã giải quyết"],
  follow_up_requested: ["follow_up_requested", "follow-up-requested", "followuprequested", "follow up requested", "chờ xử lý"],
};

/** Trạng thái chuẩn của phản hồi; giá trị lạ coi là "follow_up_requested". */
export const getFeedbackStatus = (status) => {
  const value = String(status || "").toLowerCase().trim();
  const compact = value.replace(/[\s\-_]/g, "");
  return (
    Object.keys(STATUS_ALIASES).find((key) => STATUS_ALIASES[key].includes(value) || (key === "follow_up_requested" && compact === "followuprequested")) ||
    "follow_up_requested"
  );
};

/** Khóa dịch cho nhãn trạng thái. */
export const FEEDBACK_STATUS_LABEL_KEYS = {
  submitted: ["submittedStatus", "Submitted"],
  acknowledged: ["acknowledgedStatus", "Acknowledged"],
  resolved: ["resolvedStatus", "Resolved"],
  follow_up_requested: ["followUpRequestedStatus", "Follow Up Requested"],
};

const CATEGORY_ALIASES = {
  projectprogress: "projectProgress",
  "tiến độ dự án": "projectProgress",
  codequality: "codeQuality",
  "chất lượng code": "codeQuality",
  technicalskills: "technicalSkills",
  "kỹ năng kỹ thuật": "technicalSkills",
  teamwork: "teamwork",
  "làm việc nhóm": "teamwork",
  other: "other",
  khác: "other",
};

/** Khóa dịch của loại phản hồi (projectProgress, codeQuality...), hoặc null nếu không nhận ra. */
export const getFeedbackCategoryKey = (category) => CATEGORY_ALIASES[String(category || "").toLowerCase()] || null;

export const getFeedbackId = (feedback) => feedback?.feedbackId || feedback?.id || feedback?._id || feedback?.feedback_id;

export const getMentorDisplay = (feedback) => ({
  name: feedback.mentorName || feedback.mentor?.displayName || feedback.mentor?.name || feedback.mentor?.email || "",
  avatarUrl: feedback.mentorAvatar || feedback.mentor?.avatarUrl || feedback.mentor?.avatar,
});

/** Số ngày kể từ ngày gửi (0 = hôm nay). */
export const daysSince = (dateString) => {
  if (!dateString) return null;
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(Math.abs(Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
};
