/** Mùa học kỳ dạng chữ hoa đầu: "SPRING" → "Spring". */
export const formatSeason = (season) => {
  if (!season) return "";
  const map = { SPRING: "Spring", SUMMER: "Summer", FALL: "Fall" };
  const key = String(season).toUpperCase();
  return map[key] || String(season).charAt(0).toUpperCase() + String(season).slice(1).toLowerCase();
};

const uniqueGroups = (topic) => {
  const groups = topic?.groups || topic?.detail?.groups || [];
  return groups.filter((g, idx, arr) => arr.findIndex((item) => item.groupId === g.groupId) === idx);
};

/** Tên mentor của đề tài; không có danh sách mentor thì dùng trường mentor đơn. */
export const getMentorNames = (topic) => {
  const names = (topic?.mentors || []).map((m) => m.mentorName).filter(Boolean);
  if (names.length) return names;
  return topic?.mentor ? [topic.mentor] : [];
};

/**
 * Trạng thái chọn đề tài của nhóm sinh viên hiện tại.
 * - hasPendingInvitation: nhóm đang chờ mentor của đề tài này duyệt.
 * - groupHasAnyPending: nhóm đang chờ duyệt ở một đề tài khác.
 * - otherGroupsSelecting: các nhóm khác đang chờ duyệt đề tài này.
 * - canSelect: đề tài mở và nhóm không có lời mời nào đang chờ.
 */
export const getTopicSelectionState = (topic, { membership, myGroupDetails, allProjects = [] } = {}) => {
  const myGroupId = membership?.groupId || myGroupDetails?.groupId || myGroupDetails?.id;
  const groups = uniqueGroups(topic);
  const hasPendingInvitation = groups.find((g) => g.groupId === myGroupId)?.status === "pending_invitation";
  const groupHasAnyPending = allProjects.some(
    (p) =>
      p.topicId !== topic?.topicId &&
      (p.groups || p.detail?.groups || []).some((g) => g.groupId === myGroupId && g.status === "pending_invitation"),
  );
  const isOpen = String(topic?.status || topic?.tags?.[0] || "").toLowerCase() === "open";
  return {
    isOpen,
    groups,
    hasPendingInvitation,
    groupHasAnyPending,
    otherGroupsSelecting: groups.filter((g) => g.groupId !== myGroupId && g.status === "pending_invitation"),
    canSelect: isOpen && !hasPendingInvitation && !groupHasAnyPending,
  };
};

/** Mở tệp đính kèm trong tab mới để tải về. */
export const openFileLink = (url, fileName) => {
  if (!url) return;
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "download";
  link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/** Nhãn trạng thái đề tài: "open" → Đang mở, còn lại → Đã đóng. */
export const getStatusLabel = (status) =>
  String(status || "").toLowerCase() === "open"
    ? "Đang mở"
    : "Đã đóng";

const MAJOR_TONES = [
  "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-300",
  "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-200",
  "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200",
];

/** Màu nhãn chuyên ngành, cố định theo vị trí của chuyên ngành trong danh sách. */
export const majorTone = (majors, majorId) => {
  const index = majors.findIndex((m) => m.majorId === majorId);
  return MAJOR_TONES[(index < 0 ? 0 : index) % MAJOR_TONES.length];
};
